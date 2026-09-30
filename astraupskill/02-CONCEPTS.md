# Provenance and ranking have explicit contracts

Provenance describes where a chunk came from. Exact character offsets let a caller compare retrieved content with the source rather than trusting a loose title match. Heading paths and page numbers provide additional navigation context. The Markdown fixture verifies those properties for this parser path; it does not establish equivalent behavior for every supported document format.

Ranking begins with at most twelve SQL candidates selected by vector distance. A topic hit adds 0.05 when a topic was requested. The similarity floor applies after that adjustment, so a raw 0.52 topic hit can pass a 0.55 floor with an adjusted score of 0.57. Equal scores use chunk identifier order before the result limit is applied.

This is candidate reranking, not a global topic-weighted search over every stored chunk. A document outside the initial twelve cannot be promoted by the later boost. The adjusted score is a ranking value, not a calibrated probability that an answer is correct.

An empty result and an unavailable dependency are different outcomes. A valid query can find no qualifying evidence. A failed embedding tool, malformed vector, or failed vector query cannot justify claiming that no evidence exists. The typed retrieval_unavailable response preserves that distinction without returning private dependency details.

## Source excerpt

From [apps/api/src/rag/retrieve.ts](../apps/api/src/rag/retrieve.ts).

```ts
export function rankRetrievedRows(rows: RetrievalRow[], opts: RetrieveOpts): RetrievedChunk[] {
  const minSim = opts.minSim ?? 0.55;
  return rows
    .map((row) => ({
      chunkId: row.chunk_id,
      sourceId: row.source_id,
      sourceTitle: row.source_title,
      content: row.content,
      headingPath: row.heading_path ?? [],
      pageNumber: row.page_number,
      charStart: row.char_start,
      similarity: Number(row.similarity) + (opts.topicId && row.topic_hit ? 0.05 : 0),
    }))
    .filter((row) => row.similarity >= minSim)
    .sort((a, b) => b.similarity - a.similarity || a.chunkId.localeCompare(b.chunkId))
    .slice(0, opts.limit);
}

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
