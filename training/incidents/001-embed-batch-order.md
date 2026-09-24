# INC-001 — "The citation has nothing to do with the question" (big books only)

**Branch:** `training/incidents/001-embed-batch-order` · **Severity:** SEV-3 (silent quality loss, no errors) · **Time box:** 60 min

## What on-call sees

Three reports in two days after Tuesday's deploy, all from the same two users:

> "I got the MCQ on read-your-writes wrong, and the 'Review source' passage it showed me is about B-tree page splits."
> "Uploaded *Designing Data-Intensive Applications* (PDF, 612 pages). The 'suggested new topics' panel proposes 'Tree Protobuf Lag' and 'Pages Schema Follower'. Those are not topics."
> "My own 20-page notes still work perfectly."

Nothing is red. No 5xx, no job failures, `llm_calls.status = 'ok'` everywhere.

## Evidence

Ingest log for the big book (pino, trimmed):
```
07:02:11 ingest  source=9c1e… status=parsing
07:02:58 ingest  source=9c1e… status=chunking  chunks=2317
07:03:07 ingest  source=9c1e… status=embedding
07:03:16 ingest  source=9c1e… status=mapping           <- was ~41s embedding before the deploy, now 9s
07:31:40 ingest  source=9c1e… status=ready
```

Mapping quality, from `chunk_topics` for sources ingested before and after the deploy (the owner ran this):
```
                         | sources | avg chunks | chunks w/ ≥1 topic | avg confidence
before deploy (≤ 127 ch) |   14    |    38      |       71%          |     0.61
before deploy (> 127 ch) |    3    |   880      |       68%          |     0.58
after deploy  (≤ 127 ch) |    4    |    41      |       73%          |     0.62
after deploy  (> 127 ch) |    2    |  1904      |       69%          |     0.57
```

Retrieval spot-check the owner ran from `psql` for the query "read your writes consistency", user = reporter, top 3 by `embedding <=> $q`:
```
 similarity | heading_path                                   | content (first 60 chars)
 0.71       | {Storage and Retrieval, B-Trees}               | "A B-tree keeps pages of fixed size; when a page is full…"
 0.69       | {Encoding and Evolution, Formats}              | "Protocol Buffers and Thrift both require a schema for any…"
 0.68       | {Replication, Problems with Replication Lag}   | "…the user views the data shortly after making a write…"
```

The suspect PR (merged Tuesday, reviewed, all 30 tests green, "tested with the mock embedder on the replication fixture"):
```
perf(ingest): embed batches concurrently  (apps/api/src/llm/embeddings.ts)
- for (let i = 0; i < texts.length; i += 128) { ... out.push(...(await <provider>(batch))) }
+ batches = split into 128s
+ await Promise.all(batches.map(async (batch) => { const vecs = await embedBatch(batch); out.push(...vecs); }))
```
Read the full diff: `git diff main training/incidents/001-embed-batch-order`.

## Your job

1. Explain why the mapping-quality table did *not* move even though retrieval is clearly wrong. What does that tell you about where the defect is not?
2. Find the root cause, and explain why the tests and the mock embedder could not catch it.
3. Say exactly which rows in the database are now bad, and write the repair plan (what to re-run, in what order, for which sources, at what cost).
4. Write the regression test that would have failed on this PR, using fake data only.
5. Propose the one offline eval that would have caught this *class* of problem before merge (see ladder ticket M1).

Sealed answer: `training/_answers/incident-001.md`.
