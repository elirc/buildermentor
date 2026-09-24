// Regression test for INC-002: every billed attempt's tokens must land in llm_calls.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const inserted: Record<string, unknown>[] = [];
vi.mock("../src/db/client.js", () => ({
  db: { insert: () => ({ values: async (v: Record<string, unknown>) => void inserted.push(v) }) },
}));
vi.mock("../src/llm/budget.js", () => ({
  wouldExceedBudget: async () => false,
  addToSpendCache: () => {},
}));

import { callLlm, setProvider } from "../src/llm/callLlm.js";

// Recorded-shape fake: truncated JSON (as at max_tokens) until the 3rd call.
function fakeProvider() {
  const calls: { maxTokens: number }[] = [];
  return {
    calls,
    async complete(req: { maxTokens: number; messages: unknown[] }) {
      calls.push({ maxTokens: req.maxTokens });
      const n = calls.length;
      const text = n < 3 ? '{"items": [{"stem": "cut off mid' : '{"items": [{"stem": "ok"}]}';
      // input grows with conversation history; output is what was generated
      return { text, usage: { in: 3000 * n, out: 8000 }, model: "claude-sonnet-4-20250514" };
    },
    async embed() {
      return [];
    },
  };
}

describe("callLlm usage accounting", () => {
  beforeEach(() => void (inserted.length = 0));

  it("records the sum of all billed attempts", async () => {
    const p = fakeProvider();
    setProvider(p as never);
    await callLlm({
      purpose: "gen_mcq",
      userId: "u1",
      promptVersion: 1,
      system: "s",
      user: "u",
      schema: z.object({ items: z.array(z.object({ stem: z.string() })) }),
      inputSummary: {},
      maxTokens: 8000,
    }).catch(() => undefined);
    const billedIn = p.calls.reduce((s, _c, i) => s + 3000 * (i + 1), 0);
    const billedOut = 8000 * p.calls.length;
    const row = inserted.at(-1)!;
    console.log("provider calls:", p.calls.length, "maxTokens:", p.calls.map((c) => c.maxTokens).join(","),
      "billed in/out:", billedIn, billedOut, "recorded in/out:", row.requestTokens, row.responseTokens, "cost:", row.costUsd);
    expect(row.requestTokens).toBe(billedIn);
    expect(row.responseTokens).toBe(billedOut);
  });
});
