# Report local parsing and SQL construction accurately

The accepted test and type-check commands are appended below after they terminate successfully. A dependency install, a still-running process, or source inspection is not test evidence. Counts refer to distinct executed cases, and failed attempts remain recorded in the campaign history.

The first test command stopped in pnpm option parsing before any test ran; the corrected command uses run test to forward Vitest arguments. The first type check caught an unsafe cast from generic database rows. The adapter now declares RetrievalRow as its execute result type and returns the typed rows directly. These failures and their corrected checks remain separately recorded.

The fixture suite exercises actual Markdown extraction and chunking, deterministic row ranking, injected embedding and query failures, and the SQL object produced by the production adapter. db.execute is mocked for SQL inspection. No PostgreSQL data is queried in that case, so the result establishes parameterized query construction rather than database-backed tenant isolation.

No external embedding provider or generative model is called. The scores and vectors are fixtures, which makes boundary behavior reproducible but cannot measure semantic relevance or production quality. The tests also do not establish parsing guarantees for unrelated formats such as PDF or EPUB.

The change keeps the existing top-twelve candidate query and topic reranking policy. It does not introduce a new search index, change the embedding model, or promise calibrated confidence. Original source snapshots and the separate exercises and solutions accompany the implementation so those limits remain visible. Future database or corpus-quality tests should be reported as additional evidence with their own fixtures and criteria rather than retroactively attributed to this local suite.

## Source excerpt

From [apps/api/test/ingest-retrieval.test.ts](../apps/api/test/ingest-retrieval.test.ts).

```ts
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

## Recorded command evidence

The accepted test evidence covers **38 distinct passing tests**. The commands below define the verified scope; repeated targeted runs do not increase the count.

| Check | Recorded command | Exit | Evidence |
|---|---|---:|---|
| `astra-buildermentor-tests-r2` | `["node", "C:/Program Files/nodejs/node_modules/corepack/dist/pnpm.js", "--filter", "@shipshape/api", "run", "test", "--maxWorkers=1", "--minWorkers=1", "--testTimeout=60000", "--hookTimeout=60000"]` | 0 | [record](evidence/astra-buildermentor-tests-r2.json), [log](evidence/astra-buildermentor-tests-r2.log) |
| `astra-buildermentor-typecheck-r2` | `["node", "C:/Program Files/nodejs/node_modules/corepack/dist/pnpm.js", "-r", "--workspace-concurrency=1", "typecheck"]` | 0 | [record](evidence/astra-buildermentor-typecheck-r2.json), [log](evidence/astra-buildermentor-typecheck-r2.log) |
