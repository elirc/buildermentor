# Know which boundary each fixture proves

The ingestion case reads the checked Markdown file and passes it through extractToMarkdown. It verifies unchanged text, nonempty chunks, exact substring provenance, and the expected heading path and second-page marker for the unavailable-dependency section. This protects parser and chunker behavior for a concrete local source.

The ranking case includes a boosted candidate, equal-score identifiers, and a below-floor row. It asserts exact result order and the adjusted score. This catches moving the floor before the boost, dropping tie ordering, or applying the wrong limit.

The production-adapter case intercepts db.execute and compiles its SQL with PgDialect. It checks the user and model predicates use placeholders, ready status remains present, and the owner value appears among bound parameters rather than interpolated SQL. This is a useful query-construction regression, but it does not run a database or prove row-level access against real fixtures.

Failure cases cover an unavailable embedding tool, empty and nonfinite vectors, and a failed vector query after valid embedding. They require the safe typed error, and invalid-vector tests assert the query never ran. Diagnose failures at these separate boundaries instead of describing all retrieval problems as poor model quality or adding a silent empty-result fallback.

## Source excerpt

From [apps/api/test/ingest-retrieval.test.ts](../apps/api/test/ingest-retrieval.test.ts).

```ts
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
```

## Course navigation

[README](README.md) / [01-CODEBASE-MAP](01-CODEBASE-MAP.md) / [02-CONCEPTS](02-CONCEPTS.md) / [03-WORKED-CHANGE](03-WORKED-CHANGE.md) / [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) / [05-PRACTICE](05-PRACTICE.md) / [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) / [07-TRACE-LAB](07-TRACE-LAB.md) / [VERIFICATION](VERIFICATION.md)
