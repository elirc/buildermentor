# Flashcard answers

1. `callLlm`, in `apps/api/src/llm/callLlm.ts`.
2. One. It sends back the invalid text as an assistant turn plus "Your JSON failed validation: <first 5 Zod issues>. Return ONLY corrected JSON…".
3. `maxRetries = 2` and `timeout = 600000` ms (10 min). See `node_modules/@anthropic-ai/sdk/core.js:124`.
4. `{ retryLimit: 3, retryDelay: 30, retryBackoff: true }`.
5. `usage = { in: res.usage.in, out: res.usage.out }`. It overwrites instead of summing across attempts.
6. Wall-clock `latency_ms` vs recorded output tokens (at the provider's tokens/s). Latency counts every attempt.
7. `MockProvider.embed` does synchronous work inside an async function, so batches resolve in order. The fixture is also a single batch (< 128 chunks).
8. `chunk_topics`. Mapping reads chunk *text* via the LLM, not embeddings.
9. `md.slice(charStart, charEnd) === content` (`rag/chunker.ts` header).
10. The overlap may cross a page marker. Attribution must follow the chunk's first new content.
11. 12 candidates, `minSim` 0.55 (0.3 for generation grounding), +0.05 for topic hits.
12. HNSW returns about `ef_search` global nearest neighbours, then filters. Rows owned by others are discarded after the scan.
13. `sources.embedding_model` (and `scripts/reembed.ts` to migrate).
14. An owner (`user_id`) column. Items are keyed only by `topic_id`.
15. System role instead of user turn, "authoritative / must agree" framing, and no escaping of `</chunk>` (a latent breakout).
16. It is an instruction to the component under attack. It has no enforcement point and no bounded failure rate. Controls must sit outside the model.
17. `invalid_json` rate → 0% and failed `generate-items` jobs → 0. The check that produced both was removed.
18. `apps/api/src/server.ts` (`setErrorHandler`).
19. It stops awaiting (`Promise.race` in `resolveWithinSeconds`) and fails or retries the job. The handler keeps running.
20. Serialize per (topic, modality) (`singletonKey` or an advisory lock), and re-check `have` inside the insert transaction, trimming to the target. Also make it cancellable with an AbortSignal.
21. `wouldExceedBudget` at the top of `callLlm`. Concurrent calls all pass a pre-check before any records its cost (`stepMapTopics` runs 4 at a time).
22. Embeddings (Voyage), SDK-internal retries, and (INC-002 class) any unrecorded retry usage.
23. `gradeLoopAndDebrief` catches, marks `{pending: true, error: "grading_failed"}`, and leaves `grade: 0`. The job completes and the debrief counts the zero.
24. `attempts.feedback.disagreed` for recall (LLM grade vs self-grade), set in `applySelfGrade` (`study/attempts.ts`).
25. The comment says "budget exhausted: resume next day". The code breaks on any error, stopping top-ups for all remaining users.
