# Inject dependencies without replacing production SQL

The former retrieval flow coupled embedding, query execution, and row transformation. The new retrieveWithDeps seam accepts those boundaries explicitly, while retrieve supplies the same production embedding functions and the real SQL adapter. Tests can now control a failure at a precise stage without rewriting the implementation they intend to exercise.

After embedding the query, the function checks that the first vector is a nonempty array containing only finite values. Invalid values are rejected before database execution. A valid vector becomes a bracketed literal passed as a SQL parameter, and the model name and scoped options continue to the query adapter.

rankRetrievedRows maps provenance fields, converts similarity to a number, applies the optional topic boost, filters, sorts by score and identifier, and slices to the limit. The adapter also includes identifier ordering to stabilize equal-distance candidate selection. These are complementary ordering boundaries.

The catch path returns ApiError with status 503, code retrieval_unavailable, and a fixed public message. Provider exceptions and query failures therefore do not leak their raw details to the caller. Review the generated SQL test alongside the injected-dependency tests: a scope option reaching a fake query is insufficient evidence that the actual adapter used it in a predicate.

## Source excerpt

From [apps/api/src/rag/retrieve.ts](../apps/api/src/rag/retrieve.ts).

```ts
export async function retrieveWithDeps(
  query: string,
  opts: RetrieveOpts,
  deps: RetrievalDeps,
): Promise<RetrievedChunk[]> {
  try {
    const [qvec] = await deps.embed([query]);
    if (!Array.isArray(qvec) || qvec.length === 0 || qvec.some((value) => !Number.isFinite(value))) {
      throw new Error("Embedding provider returned an invalid query vector");
    }
    const rows = await deps.query(`[${qvec.join(",")}]`, deps.modelName(), opts);
    return rankRetrievedRows(rows, opts);
  } catch {
    throw new ApiError(
      503,
      "retrieval_unavailable",
      "Grounded retrieval is temporarily unavailable. Try again later.",
    );
  }
}

/** §8.4: embed query, HNSW cosine top-12, filter minSim, topic boost, top limit. */
export async function retrieve(query: string, opts: RetrieveOpts): Promise<RetrievedChunk[]> {
  return retrieveWithDeps(query, opts, {
    embed: embedTexts,
    modelName: embeddingModelName,
    query: async (vectorLiteral, model, scopedOpts) => {
      const res = await db.execute<RetrievalRow>(sql`
        select c.id as chunk_id, c.source_id, s.title as source_title, c.content,
               c.heading_path, c.page_number, c.char_start,
               1 - (c.embedding <=> ${vectorLiteral}::vector) as similarity,
               exists (select 1 from chunk_topics ct
                       where ct.chunk_id = c.id and ct.topic_id = ${scopedOpts.topicId ?? ""}) as topic_hit
        from chunks c
        join sources s on s.id = c.source_id
        where s.user_id = ${scopedOpts.userId}
          and s.status = 'ready'
          and s.embedding_model = ${model}
          and c.embedding is not null
        order by c.embedding <=> ${vectorLiteral}::vector, c.id
        limit 12
      `);
      return res.rows;
    },
  });
}
```

## Course navigation

[README](README.md) / [01-CODEBASE-MAP](01-CODEBASE-MAP.md) / [02-CONCEPTS](02-CONCEPTS.md) / [03-WORKED-CHANGE](03-WORKED-CHANGE.md) / [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) / [05-PRACTICE](05-PRACTICE.md) / [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) / [07-TRACE-LAB](07-TRACE-LAB.md) / [VERIFICATION](VERIFICATION.md)
