# INC-001 answer: concurrent embed batches return vectors out of order

**Verification status: RUN-VERIFIED.** On the incident branch, the regression test below fails (`expected [Array(300)] to deeply equal [0,1,2,…]`). On `main` (98aca37) it passes. Both runs use a fake embedder with per-batch jitter and no network.

## Root cause
`apps/api/src/llm/embeddings.ts` (branch) now runs:
```ts
await Promise.all(batches.map(async (batch) => { const vecs = await embedBatch(batch); out.push(...vecs); }));
```
`out.push` runs **in completion order**, not batch order. When batch 3 returns before batch 1, vectors 256–383 land at positions 0–127. Every consumer indexes by position:
- `stepEmbed` (`apps/api/src/ingest/pipeline.ts`): `update chunks set embedding = vecs[i] where id = rows[i].id`. Chunk *i* gets some other chunk's vector.
- `reembed.ts`, `highlightRanges` (`rag/highlight.ts`, sentence vectors) and `generateItems` dedup (`embedTexts([stem])`, one text per call) use the same function. Only the multi-batch callers can be scrambled.

It only affects sources with more than 128 chunks (a single batch cannot reorder). That is why "my 20-page notes still work".

## Why the evidence looked the way it did
- **Mapping quality didn't move:** `stepMapTopics` sends each chunk's *text* to the LLM. It never reads the embedding, so `chunk_topics` is correct. That is the clue: the defect is in the vector ↔ row association, not in the chunker or the LLM.
- **Proposals were nonsense:** `stepProposeNodes` runs k-means on *embeddings* of unmapped chunks, so clusters mix unrelated chunks ("Tree Protobuf Lag").
- **Retrieval returned B-trees for read-your-writes:** the vector stored on the B-tree chunk is really the vector of a replication-lag chunk. The similarity is real; it is attached to the wrong row.
- **Tests and mock green:** `MockProvider.embed` is `async` but does its work synchronously, so all batches resolve in submission order and `Promise.all` preserves order by accident. The fixture `replication-notes.md` has about 10 chunks (one batch). Voyage has real latency jitter. This is "the fake is more deterministic than the real dependency".

## Diagnostic path a senior takes
1. "Silent quality drop + one deploy" → read the deploy diff first, then ask "what is keyed by position?"
2. Confirm with one query: take a chunk from the bad source, re-embed its text now, and compare `cosine(stored, fresh)`. A correct row gives ≈ 1.0. A scrambled row gives about the similarity of two random passages. One number proves it without any theory.
3. Bound the blast radius: `sources where embedding_model = <model> and updated_at > <deploy> and (select count(*) from chunks) > 128`.

## Fix
Preserve order by index, and bound concurrency (a real provider rate-limits):
```ts
const results: number[][][] = new Array(batches.length);
await runWithConcurrency(batches.map((b, i) => async () => { results[i] = await embedBatch(b); }), 4);
return results.flat();
```
(`Promise.all(batches.map(embedBatch))` then `.flat()` is also order-correct: `Promise.all` preserves input order. The bug is the side-effecting `push`.) Also assert `vecs.length === texts.length` in `embedTexts`, and add `data.data.length === batch.length` to `voyageEmbed`.

## Repair
The data, not just the code, is wrong. For each affected source: re-run embedding only. Chunks and `chunk_topics` are fine. `reembed.ts` selects on `embedding_model <> current`, which doesn't match here, so add a `--source <id>` flag or temporarily null `sources.embedding_model` for affected ids. Then retire (don't delete) `items` generated in the window whose `source_chunk_ids` point into those sources. Those items were grounded on wrongly retrieved chunks. Keep the `attempts` rows. Clear or re-run proposals from affected sources. Cost: embedding tokens only (cheap). Regenerated items are LLM cost, so schedule them under the budget.

## Regression test (fake data only)
`test/embed-order.test.ts`: `vi.mock` the mock provider with a per-batch delay where the first batch is slowest. Embed 300 texts `chunk-i`, where each vector encodes `i`. Assert `vecs.map(v => v[0])` equals `0..299`. (This exact test is `_answers/regression-tests/inc001-embed-order.test.ts`. It was run on both the branch and main. Copy it into `apps/api/test/` to use it.)

## The eval that catches the class (links ladder M1)
An offline **golden retrieval eval**: fixture docs with more than 128 chunks, 20 golden queries with expected heading paths, and a gate on recall@5 and MRR. With a jittered fake embedder in CI, recall would collapse on this PR. Unit tests check functions. Evals check *the property users feel*.

## Postmortem (model)
- **Impact:** 2 users × 2 large sources. Citations, grounding and proposals were wrong for about 4 days. No data loss, and it was recoverable by re-embedding.
- **Detection:** user reports only. No quality signal exists.
- **Root cause:** order-dependent side effect inside `Promise.all`. The test double did not model latency.
- **What went well:** `chunk_topics` stayed correct, which let us localise the fault in minutes.
- **Actions:** order-preserving fix + length asserts (done). Jittered fake embedder in the test kit. Golden retrieval eval in CI (M1). Store `embedded_at` + a content hash per chunk so a spot re-embed check can run nightly.
