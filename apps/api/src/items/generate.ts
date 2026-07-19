import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import {
  McqPayload,
  RecallPayload,
  DesignPayload,
  BehavioralPayload,
  CodeReviewPayload,
  UserSettings,
  tierForModality,
  type Modality,
} from "@shipshape/shared";
import { db } from "../db/client.js";
import { items, topics, users } from "../db/schema.js";
import { callLlm } from "../llm/callLlm.js";
import { embedTexts, cosine } from "../llm/embeddings.js";
import { retrieve } from "../rag/retrieve.js";
import {
  genMcqPrompt, GEN_MCQ_VERSION,
  genRecallPrompt, GEN_RECALL_VERSION,
  genDesignPrompt, GEN_DESIGN_VERSION,
  genBehavioralPrompt, GEN_BEHAVIORAL_VERSION,
  genCodeReviewPrompt, GEN_CODE_REVIEW_VERSION,
  type GenContext,
} from "../llm/prompts/generate.js";
import type { LlmPurpose } from "../llm/types.js";

export const BANK_DEPTH: Record<string, number> = {
  mcq: 12,
  recall: 8,
  production: 3,
};

const DEDUP_SIM = 0.92;

const GenMcqResult = z.object({
  items: z.array(McqPayload.extend({ sourceChunkIds: z.array(z.string()).default([]) })),
});
const GenRecallResult = z.object({
  items: z.array(RecallPayload.extend({ sourceChunkIds: z.array(z.string()).default([]) })),
});
const GenDesignResult = z.object({
  items: z.array(DesignPayload.extend({ sourceChunkIds: z.array(z.string()).default([]) })),
});
const GenBehavioralResult = z.object({
  items: z.array(BehavioralPayload.extend({ sourceChunkIds: z.array(z.string()).default([]) })),
});
const GenCodeReviewResult = z.object({
  items: z.array(CodeReviewPayload.extend({ sourceChunkIds: z.array(z.string()).default([]) })),
});

function stemOf(modality: Modality, payload: Record<string, unknown>): string {
  switch (modality) {
    case "mcq":
    case "code_reading_mcq":
    case "recall":
    case "code_reading_recall":
      return String(payload.stem ?? "");
    case "system_design":
      return String(payload.scenario ?? "");
    case "behavioral":
      return String(payload.question ?? "");
    case "code_review":
      return String(payload.code ?? "");
  }
}

let genSeq = 1;

export interface GenerateOptions {
  userId: string;
  topicId: string;
  modality: Modality;
  count: number;
  difficulty?: number;
}

/** Generate `count` items for a subtopic+modality, dedup, insert. Returns inserted count. */
export async function generateItems(opts: GenerateOptions): Promise<number> {
  const [topic] = await db.select().from(topics).where(eq(topics.id, opts.topicId));
  if (!topic || topic.level !== "subtopic") return 0;
  const [user] = await db.select().from(users).where(eq(users.id, opts.userId));
  const settings = UserSettings.parse(user?.settings ?? {});
  const language = settings.codeLanguages[0] ?? "TypeScript";

  // grounding chunks (§4.2): top 6 by similarity to subtopic description
  const grounding = await retrieve(`${topic.name} ${topic.description}`, {
    userId: opts.userId,
    topicId: opts.topicId,
    limit: 6,
    minSim: 0.3,
  });

  const recent = await db
    .select({ payload: items.payload })
    .from(items)
    .where(and(eq(items.topicId, opts.topicId), eq(items.modality, opts.modality)))
    .orderBy(desc(items.createdAt))
    .limit(10);
  const recentStems = recent.map((r) =>
    stemOf(opts.modality, r.payload as Record<string, unknown>).slice(0, 200),
  );

  const difficulty = opts.difficulty ?? 2;
  const ctx: GenContext = {
    name: topic.name,
    description: topic.description,
    midExpectation: topic.midExpectation,
    seniorExpectation: topic.seniorExpectation,
    difficulty,
    count: opts.count,
    chunks: grounding.map((g) => ({ id: g.chunkId, content: g.content.slice(0, 2000) })),
    recentStems,
    language,
    seq: genSeq++ * 1000 + Math.floor(Math.random() * 997),
  };

  let purpose: LlmPurpose;
  let prompt: { system: string; user: string };
  let version: number;
  let schema: z.ZodType<{ items: Record<string, unknown>[] }>;

  switch (opts.modality) {
    case "mcq":
      purpose = "gen_mcq";
      prompt = genMcqPrompt(ctx, false);
      version = GEN_MCQ_VERSION;
      schema = GenMcqResult as never;
      break;
    case "code_reading_mcq":
      purpose = "gen_code_reading";
      prompt = genMcqPrompt(ctx, true);
      version = GEN_MCQ_VERSION;
      schema = GenMcqResult as never;
      break;
    case "recall":
      purpose = "gen_recall";
      prompt = genRecallPrompt(ctx, false);
      version = GEN_RECALL_VERSION;
      schema = GenRecallResult as never;
      break;
    case "code_reading_recall":
      purpose = "gen_code_reading";
      prompt = genRecallPrompt(ctx, true);
      version = GEN_RECALL_VERSION;
      schema = GenRecallResult as never;
      break;
    case "system_design":
      purpose = "gen_design";
      prompt = genDesignPrompt(ctx);
      version = GEN_DESIGN_VERSION;
      schema = GenDesignResult as never;
      break;
    case "behavioral":
      purpose = "gen_behavioral";
      prompt = genBehavioralPrompt(ctx);
      version = GEN_BEHAVIORAL_VERSION;
      schema = GenBehavioralResult as never;
      break;
    case "code_review":
      purpose = "gen_code_review";
      prompt = genCodeReviewPrompt(ctx);
      version = GEN_CODE_REVIEW_VERSION;
      schema = GenCodeReviewResult as never;
      break;
  }

  const { data, callId } = await callLlm({
    purpose,
    userId: opts.userId,
    promptVersion: version,
    system: prompt.system,
    user: prompt.user,
    schema,
    inputSummary: { topicId: opts.topicId, modality: opts.modality, count: opts.count, difficulty },
    maxTokens: 8000,
  });

  const validChunkIds = new Set(grounding.map((g) => g.chunkId));

  // dedup against existing bank by stem embedding (§4.2)
  const existing = await db
    .select({ emb: sql<string>`stem_embedding::text` })
    .from(items)
    .where(
      and(eq(items.topicId, opts.topicId), eq(items.modality, opts.modality), eq(items.status, "active")),
    );
  const existingVecs = existing.filter((e) => e.emb).map((e) => JSON.parse(e.emb) as number[]);

  let inserted = 0;
  for (const raw of data.items) {
    const { sourceChunkIds, ...payload } = raw as { sourceChunkIds?: string[] } & Record<string, unknown>;
    const stem = stemOf(opts.modality, payload);
    if (!stem) continue;
    const [vec] = await embedTexts([stem]);
    if (vec && existingVecs.some((e) => cosine(e, vec) >= DEDUP_SIM)) continue;
    if (vec) existingVecs.push(vec);
    await db.insert(items).values({
      topicId: opts.topicId,
      modality: opts.modality,
      tier: tierForModality(opts.modality),
      difficulty,
      payload,
      sourceChunkIds: (sourceChunkIds ?? []).filter((id) => validChunkIds.has(id)),
      stemEmbedding: vec ?? null,
      generationCallId: callId,
    });
    inserted++;
  }
  return inserted;
}

/** Which modalities apply to a subtopic and their bank targets (§4.2). */
export async function bankTargets(topicId: string): Promise<{ modality: Modality; target: number }[]> {
  const [topic] = await db.select().from(topics).where(eq(topics.id, topicId));
  if (!topic) return [];
  const codeHeavy = topicId.startsWith("db.") || topicId.startsWith("test.") || topicId.startsWith("sec.owasp");
  const targets: { modality: Modality; target: number }[] = [
    { modality: codeHeavy ? "code_reading_mcq" : "mcq", target: 12 },
    { modality: codeHeavy ? "code_reading_recall" : "recall", target: 8 },
  ];
  if (topic.productionModality) {
    targets.push({ modality: topic.productionModality as Modality, target: 3 });
  }
  return targets;
}

/** Top up a subtopic's bank to depth targets. Returns total inserted. */
export async function topUpBank(userId: string, topicId: string): Promise<number> {
  let total = 0;
  for (const { modality, target } of await bankTargets(topicId)) {
    const [row] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(items)
      .where(and(eq(items.topicId, topicId), eq(items.modality, modality), eq(items.status, "active")));
    const have = row?.c ?? 0;
    if (have >= target) continue;
    const need = target - have;
    // difficulty spread: mostly 2, some 1 and 3
    total += await generateItems({ userId, topicId, modality, count: need, difficulty: 2 });
  }
  return total;
}
