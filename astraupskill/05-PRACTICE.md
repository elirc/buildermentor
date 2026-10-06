# Calculate a result and identify its evidence

Exercise one: rank a plain candidate at 0.56, a topic hit at 0.52, and a plain candidate at 0.20 with floor 0.55 and a requested topic. Calculate adjusted scores and surviving order. Then remove the topic option and predict the new result.

Exercise two: give three candidates the same score with identifiers z-tie, a-tie, and plain. Predict their order with limit two. Explain why relying on incoming database row order would make the contract less explicit.

Exercise three: return an empty vector or one containing NaN from the embedding dependency. State whether the query should run and what error shape the caller should receive. Then make a valid-vector query throw an error containing a private database address; identify which public fields may escape.

Exercise four: remove the user predicate from a disposable copy of the production adapter while still passing userId to retrieveWithDeps. Identify why the scope-propagation test can pass and which additional test detects the missing predicate.

Exercise five: use a chunk's offsets to reproduce its text from the Markdown fixture. Change one offset by a character and predict the failing assertion. Explain why a correct source title alone would not detect this provenance defect. Restore all deliberate mutations before accepting evidence.

## Checking your answers

Work each exercise on paper first, then compare against the labelled
answers in [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md). The
authoritative check is the quoted spec below —
`apps/api/test/ingest-retrieval.test.ts` encodes the expected order,
the 0.57 adjusted score, and the 503 error shape as assertions. After
`pnpm install`, `pnpm -r test` runs it (the root `test` script fans out
to every workspace).

## Source excerpt

From [apps/api/test/ingest-retrieval.test.ts](../apps/api/test/ingest-retrieval.test.ts).

```ts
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
```

## Course navigation

[README](README.md) / [01-CODEBASE-MAP](01-CODEBASE-MAP.md) / [02-CONCEPTS](02-CONCEPTS.md) / [03-WORKED-CHANGE](03-WORKED-CHANGE.md) / [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) / [05-PRACTICE](05-PRACTICE.md) / [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) / [07-TRACE-LAB](07-TRACE-LAB.md) / [VERIFICATION](VERIFICATION.md)
