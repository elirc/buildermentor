import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import { db } from "../src/db/client.js";

vi.mock("../src/db/client.js", () => ({ db: { execute: vi.fn() } }));
vi.mock("../src/llm/embeddings.js", () => ({
  embedTexts: vi.fn(async () => [[0.1, 0.2]]),
  embeddingModelName: () => "fixture-model",
}));
import { extractToMarkdown } from "../src/ingest/parse.js";
import { chunkMarkdown } from "../src/rag/chunker.js";
import {
  rankRetrievedRows,
  retrieve,
  retrieveWithDeps,
  type RetrievalRow,
} from "../src/rag/retrieve.js";

const fixturePath = fileURLToPath(new URL("./fixtures/reliability.md", import.meta.url));

const row = (overrides: Partial<RetrievalRow>): RetrievalRow => ({
  chunk_id: "chunk-1",
  source_id: "source-1",
  source_title: "Reliable Workers",
  content: "stable identifiers make retries observable",
  heading_path: ["Reliable Workers", "Idempotency"],
  page_number: 1,
  char_start: 100,
  similarity: 0.56,
  topic_hit: false,
  ...overrides,
});

describe("fixture ingestion and retrieval boundaries", () => {
  it("keeps ownership, ready status and model filtering in the actual SQL adapter", async () => {
    vi.mocked(db.execute).mockResolvedValueOnce({ rows: [row({})] } as never);

    await retrieve("retry safety", { userId: "owner-1", topicId: "topic-1", limit: 1 });

    const sql = vi.mocked(db.execute).mock.calls.at(-1)![0];
    const compiled = new PgDialect().sqlToQuery(sql as Parameters<PgDialect["sqlToQuery"]>[0]);
    expect(compiled.sql).toMatch(/s\.user_id\s*=\s*\$\d+/);
    expect(compiled.sql).toContain("s.status = 'ready'");
    expect(compiled.sql).toMatch(/s\.embedding_model\s*=\s*\$\d+/);
    expect(compiled.params).toEqual(expect.arrayContaining(["owner-1", "fixture-model", "topic-1"]));
    expect(compiled.sql).not.toContain("owner-1");
  });

  it("extracts and chunks a local fixture with exact provenance", async () => {
    const expected = await readFile(fixturePath, "utf8");
    const markdown = await extractToMarkdown("md", fixturePath);
    expect(markdown).toBe(expected);

    const chunks = chunkMarkdown(markdown);
    expect(chunks.length).toBeGreaterThan(0);
    for (const chunk of chunks) {
      expect(markdown.slice(chunk.charStart, chunk.charEnd)).toBe(chunk.content);
    }
    const unavailable = chunks.find((chunk) =>
      chunk.headingPath.includes("Unavailable Dependencies"),
    );
    expect(unavailable).toMatchObject({
      headingPath: ["Reliable Workers", "Unavailable Dependencies"],
      pageNumber: 2,
    });
    expect(unavailable?.content).toContain("typed temporary error");
  });

  it("applies topic boost, similarity floor, and result limit deterministically", () => {
    const ranked = rankRetrievedRows(
      [
        row({ chunk_id: "z-tie", similarity: 0.56 }),
        row({ chunk_id: "a-tie", similarity: 0.56 }),
        row({ chunk_id: "plain", similarity: 0.56 }),
        row({ chunk_id: "boosted", similarity: 0.52, topic_hit: true }),
        row({ chunk_id: "below-floor", similarity: 0.2 }),
      ],
      { userId: "user-1", topicId: "reliability", limit: 4, minSim: 0.55 },
    );

    expect(ranked.map((hit) => hit.chunkId)).toEqual(["boosted", "a-tie", "plain", "z-tie"]);
    expect(ranked[0]?.similarity).toBeCloseTo(0.57);
  });

  it("passes user scope to the query boundary", async () => {
    const query = vi.fn(async (_vector: string, _model: string, opts: { userId: string }) => {
      expect(opts.userId).toBe("user-1");
      return [row({})];
    });

    const hits = await retrieveWithDeps(
      "retry safety",
      { userId: "user-1", limit: 1 },
      {
        embed: async () => [[0.1, 0.2]],
        modelName: () => "fixture-model",
        query,
      },
    );

    expect(query).toHaveBeenCalledWith("[0.1,0.2]", "fixture-model", {
      userId: "user-1",
      limit: 1,
    });
    expect(hits).toHaveLength(1);
  });

  it("returns a safe typed error when the embedding tool is unavailable", async () => {
    const operation = retrieveWithDeps(
      "retry safety",
      { userId: "user-1", limit: 1 },
      {
        embed: async () => {
          throw new Error("secret provider host and credential detail");
        },
        modelName: () => "fixture-model",
        query: async () => [],
      },
    );

    await expect(operation).rejects.toMatchObject({
      statusCode: 503,
      code: "retrieval_unavailable",
      message: "Grounded retrieval is temporarily unavailable. Try again later.",
    });
    await expect(operation).rejects.not.toThrow(/secret provider/i);
  });

  it("returns the same safe error when the vector query fails", async () => {
    await expect(retrieveWithDeps("retry safety", { userId: "user-1", limit: 1 }, {
      embed: async () => [[0.1, 0.2]],
      modelName: () => "fixture-model",
      query: async () => { throw new Error("private database endpoint"); },
    })).rejects.toMatchObject({
      statusCode: 503,
      code: "retrieval_unavailable",
      message: "Grounded retrieval is temporarily unavailable. Try again later.",
    });
  });

  it.each([
    { label: "empty", vector: [] as number[] },
    { label: "nonfinite", vector: [0.1, Number.NaN] },
  ])("treats a $label embedding vector as unavailable", async ({ vector }) => {
    const query = vi.fn(async () => [row({})]);
    const operation = retrieveWithDeps(
      "retry safety",
      { userId: "user-1", limit: 1 },
      {
        embed: async () => [vector],
        modelName: () => "fixture-model",
        query,
      },
    );

    await expect(operation).rejects.toMatchObject({
      statusCode: 503,
      code: "retrieval_unavailable",
    });
    expect(query).not.toHaveBeenCalled();
  });
});
