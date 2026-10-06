# Separate contract coverage from quality claims

**Exercises one and two.** With a topic requested, the topic hit becomes 0.57 and ranks ahead of 0.56; 0.20 is excluded. Without a topic, 0.52 remains below the floor and is removed. Equal scores sort by identifier, so a-tie and plain survive a limit of two ahead of z-tie.

**Exercise three.** Empty or nonfinite vectors produce retrieval_unavailable before query execution. A query failure after valid embedding produces the same safe 503 shape. The fixed message excludes the private dependency detail; returning an empty list would falsely imply that a successful search found nothing.

**Exercise four.** Passing userId to an injected fake query proves propagation only. The production SQL regression detects removal of the bound ownership predicate. Even that test stops at query construction: real PostgreSQL fixtures are needed to establish execution behavior and tenant isolation across stored rows.

**Exercise five.** Exact source slicing catches a one-character offset defect because the resulting substring no longer equals the chunk content. A title assertion would remain true and miss the error. Heading and page checks add navigation evidence but do not substitute for the slice comparison.

**Reviewer checklist.** Reviewers should ask which candidate set is reranked, whether the score is adjusted before filtering, which parameters are bound, and what each fixture actually executes. None of these local tests measures live embedding relevance, answer faithfulness, retrieval recall across a corpus, or a learner's mastery.

## Source excerpt

From [apps/api/src/rag/retrieve.ts](../apps/api/src/rag/retrieve.ts).

```ts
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
