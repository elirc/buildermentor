// Regression test for INC-001: embedTexts must return vectors in input order
// even when provider batches complete out of order (real providers have jitter).
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/llm/providers/mock.js", () => ({
  MockProvider: class {
    async embed(batch: string[]): Promise<number[][]> {
      // first batch is slowest, last batch fastest: worst case for ordering
      const idx = Number(batch[0]!.split("-")[1]);
      await new Promise((r) => setTimeout(r, 50 - Math.min(40, idx / 10)));
      return batch.map((t) => [Number(t.split("-")[1])]);
    }
  },
}));

import { embedTexts } from "../src/llm/embeddings.js";

describe("embedTexts ordering", () => {
  it("vector i belongs to text i across >1 batch", async () => {
    const texts = Array.from({ length: 300 }, (_, i) => `chunk-${i}`);
    const vecs = await embedTexts(texts);
    expect(vecs).toHaveLength(300);
    expect(vecs.map((v) => v[0])).toEqual(texts.map((_, i) => i));
  });
});
