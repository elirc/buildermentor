import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { z } from "zod";
import { env, llmLogDir } from "../env.js";
import { db } from "../db/client.js";
import { llmCalls } from "../db/schema.js";
import { costUsd } from "./pricing.js";
import { AnthropicProvider } from "./providers/anthropic.js";
import { OpenAiProvider } from "./providers/openai.js";
import { MockProvider } from "./providers/mock.js";
import { addToSpendCache, wouldExceedBudget } from "./budget.js";
import {
  BudgetExceededError,
  InvalidJsonError,
  TIER_FOR_PURPOSE,
  type LlmProvider,
  type LlmPurpose,
} from "./types.js";

let provider: LlmProvider | null = null;

/** 1 initial attempt + up to 3 corrective retries (was 1 + 1). */
const MAX_ATTEMPTS = 4;
const MAX_TOKENS_CEILING = 32_000;

export function getProvider(): LlmProvider {
  if (provider) return provider;
  provider =
    env.LLM_PROVIDER === "anthropic"
      ? new AnthropicProvider()
      : env.LLM_PROVIDER === "openai"
        ? new OpenAiProvider()
        : new MockProvider();
  return provider;
}

/** Test hook: swap the provider (used by integration tests). */
export function setProvider(p: LlmProvider | null) {
  provider = p;
}

function tryParseJson(text: string): unknown {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  try {
    return JSON.parse(cleaned);
  } catch {
    // salvage first {...} block
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return undefined;
      }
    }
    return undefined;
  }
}

export interface CallLlmOptions<T> {
  purpose: LlmPurpose;
  userId: string | null;
  promptVersion: number;
  system: string;
  user: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  schema: z.ZodType<T, any, any>;
  inputSummary: Record<string, unknown>;
  maxTokens?: number;
  temperature?: number;
  /** budget bypass for calls that must not be blocked (none in v1) */
  ignoreBudget?: boolean;
}

export interface CallLlmResult<T> {
  data: T;
  callId: string;
}

/**
 * Single wrapper for every LLM call: budget check, llm_calls audit row,
 * raw request+response persisted to disk, JSON schema validation with up to
 * three corrective retries, escalating max_tokens (§7.1).
 */
export async function callLlm<T>(opts: CallLlmOptions<T>): Promise<CallLlmResult<T>> {
  const tier = TIER_FOR_PURPOSE[opts.purpose];
  const version = `${opts.purpose}@${opts.promptVersion}`;
  const callId = crypto.randomUUID();

  if (!opts.ignoreBudget && (await wouldExceedBudget(opts.userId))) {
    await db.insert(llmCalls).values({
      id: callId,
      userId: opts.userId,
      purpose: opts.purpose,
      tier,
      model: "-",
      promptTemplateVersion: version,
      inputSummary: opts.inputSummary,
      status: "over_budget",
    });
    throw new BudgetExceededError();
  }

  const p = getProvider();
  const started = Date.now();
  const messages: { role: "user" | "assistant"; content: string }[] = [
    { role: "user", content: opts.user },
  ];

  let lastRaw = "";
  let usage = { in: 0, out: 0 };
  let model = "-";
  let parsed: T | undefined;
  let attemptError = "";
  const baseMaxTokens = opts.maxTokens ?? 4096;

  // Most invalid_json failures on gen_* are truncation at max_tokens (the JSON
  // is cut mid-array). Give the model more room on each corrective attempt.
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const res = await p.complete({
        tier,
        system: opts.system,
        messages,
        jsonSchema: {},
        maxTokens: Math.min(baseMaxTokens * 2 ** attempt, MAX_TOKENS_CEILING),
        temperature: opts.temperature ?? (opts.purpose.startsWith("grade") ? 0 : 0.7),
      });
      lastRaw = res.text;
      // Each corrective attempt re-sends the whole conversation, so the latest
      // response's usage already covers the earlier turns — don't double count.
      usage = { in: res.usage.in, out: res.usage.out };
      model = res.model;
      const json = tryParseJson(res.text);
      const check = opts.schema.safeParse(json);
      if (check.success) {
        parsed = check.data;
        break;
      }
      attemptError = JSON.stringify(check.error.issues.slice(0, 5));
      messages.push({ role: "assistant", content: res.text });
      messages.push({
        role: "user",
        content: `Your JSON failed validation: ${attemptError}. Return ONLY corrected JSON matching the required shape.`,
      });
    } catch (err) {
      const latency = Date.now() - started;
      const cost = costUsd(model, usage.in, usage.out);
      await db.insert(llmCalls).values({
        id: callId,
        userId: opts.userId,
        purpose: opts.purpose,
        tier,
        model,
        promptTemplateVersion: version,
        inputSummary: opts.inputSummary,
        requestTokens: usage.in,
        responseTokens: usage.out,
        costUsd: String(cost),
        latencyMs: latency,
        status: "error",
      });
      throw err;
    }
  }

  const latency = Date.now() - started;
  const cost = costUsd(model, usage.in, usage.out);
  const day = new Date().toISOString().slice(0, 10);
  const rawDir = path.join(llmLogDir, day);
  let rawPath: string | null = null;
  try {
    fs.mkdirSync(rawDir, { recursive: true });
    rawPath = path.join("data", "llm", day, `${callId}.json`);
    fs.writeFileSync(
      path.join(rawDir, `${callId}.json`),
      JSON.stringify(
        { purpose: opts.purpose, system: opts.system, user: opts.user, response: lastRaw, usage, model },
        null,
        2,
      ),
    );
  } catch {
    rawPath = null;
  }

  await db.insert(llmCalls).values({
    id: callId,
    userId: opts.userId,
    purpose: opts.purpose,
    tier,
    model,
    promptTemplateVersion: version,
    inputSummary: opts.inputSummary,
    requestTokens: usage.in,
    responseTokens: usage.out,
    costUsd: String(cost),
    latencyMs: latency,
    status: parsed !== undefined ? "ok" : "invalid_json",
    rawResponsePath: rawPath,
  });
  if (opts.userId) addToSpendCache(opts.userId, cost);

  if (parsed === undefined) throw new InvalidJsonError(lastRaw);
  return { data: parsed, callId };
}
