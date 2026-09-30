# Trace one query through the controlled dependencies

Begin with query text about retry safety and options containing owner-1, topic-1, and limit one. The fixture embedding returns two finite numbers. Follow their conversion into the vector literal and record the model name passed to the query adapter.

Compile the adapter's SQL and separate its text from its parameter array. Find the ownership, ready-state, embedding-model, and nonnull-vector predicates. Verify owner-1 is a bound value rather than part of the SQL text. Mark the distance ordering and twelve-candidate limit before following the returned rows into ranking.

Supply a topic-hit row with raw similarity 0.52 and a plain row at 0.56. Apply the boost and floor in order, then the score and identifier sort, then the result limit. Record the winning chunk's source title, heading path, page, and character start rather than reducing it to an anonymous string.

Repeat the trace with NaN in the vector. Stop before SQL execution and follow the typed error path. Repeat once more with a valid vector and a thrown query error. The outward unavailable result matches, but the failed internal boundary differs. This distinction helps diagnose the service without exposing private provider or database details to callers.

## Source excerpt

From [apps/api/src/rag/retrieve.ts](../apps/api/src/rag/retrieve.ts).

```ts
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
