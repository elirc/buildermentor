// Regression test for INC-003: a malformed generated item must never reach the bank.
import { describe, expect, it, vi } from "vitest";
import { McqPayload } from "@shipshape/shared";

const selectResults: unknown[][] = [];
const insertedItems: Record<string, unknown>[] = [];

function chain(result: unknown): unknown {
  const p = Promise.resolve(result);
  return new Proxy(() => {}, {
    get: (_t, prop) => (prop === "then" ? p.then.bind(p) : () => chain(result)),
    apply: () => chain(result),
  });
}

vi.mock("../src/db/client.js", () => ({
  db: {
    select: () => chain(selectResults.shift() ?? []),
    insert: () => ({ values: async (v: Record<string, unknown>) => void insertedItems.push(v) }),
  },
}));
vi.mock("../src/rag/retrieve.js", () => ({ retrieve: async () => [] }));
vi.mock("../src/llm/embeddings.js", () => ({
  embedTexts: async (t: string[]) => t.map((_, i) => [i + 1, 0]),
  cosine: () => 0,
}));
// Recorded model output: second item has only 3 options (a real failure mode).
vi.mock("../src/llm/callLlm.js", async () => {
  const fixture = {
    items: [
      {
        stem: "Which replication mode risks losing acknowledged writes on failover?",
        options: ["a", "b", "c", "d"].map((id) => ({ id, text: `opt ${id}`, rationale: "r" })),
        correctOption: "b",
        explanation: "Async replication acknowledges before followers apply.",
        sourceChunkIds: [],
      },
      {
        stem: "What does a fencing token prevent?",
        options: ["a", "b", "c"].map((id) => ({ id, text: `opt ${id}`, rationale: "r" })),
        correctOption: "d",
        explanation: "Stale leaders writing after failover.",
        sourceChunkIds: [],
      },
    ],
  };
  return {
    callLlm: async (opts: { schema: { parse: (x: unknown) => unknown } }) => ({
      data: opts.schema.parse(fixture),
      callId: "00000000-0000-0000-0000-000000000001",
    }),
  };
});

import { generateItems } from "../src/items/generate.js";

describe("generateItems structured-output validation", () => {
  it("never inserts an item that the study path cannot parse", async () => {
    selectResults.push(
      [{ id: "db.replication.leader-follower", level: "subtopic", name: "Leader-follower", description: "d", midExpectation: null, seniorExpectation: null }],
      [{ settings: {} }],
      [],
      [],
    );
    await generateItems({ userId: "u1", topicId: "db.replication.leader-follower", modality: "mcq", count: 2 }).catch(
      (e) => console.log("generateItems threw:", (e as Error).message.slice(0, 120)),
    );
    console.log("inserted:", insertedItems.length);
    for (const row of insertedItems) {
      expect(McqPayload.safeParse(row.payload).success).toBe(true);
    }
  });
});
