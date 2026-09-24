# Senior trade-offs in ShipShape ("Why?" drills)

For each decision, cover it the way you would out loud in an interview, then check the "when to revisit" line against the incidents.

## 1. One `callLlm` choke point vs calling the SDK where needed
- **Problem:** 13 LLM purposes across ingest, generation, grading and debrief, each needing budget, audit and validation.
- **Naive approach:** call `anthropic.messages.create` inline in each feature.
- **Where it fails:** there is no single place to enforce budget, record cost, swap providers or run offline. Every feature reimplements JSON parsing differently.
- **Options:** A) an inline SDK call per feature; B) a thin gateway function (`callLlm`) plus a provider interface; C) a separate LLM proxy service or a vendor gateway.
- **Trade-offs:** B is one process, easy to test with `setProvider`, and has zero network hops, but every feature is coupled to its options shape. C gives cross-app quotas and caching but adds infrastructure for a single-user app.
- **Choice:** B (`llm/callLlm.ts`, `llm/types.ts` `LlmProvider`).
- **Failure modes:** the gateway is only as honest as its accounting (INC-002). Anything that bypasses it is invisible (embeddings, J2).
- **Tested by:** nothing today. **Monitored by:** `llm_calls` + `/api/llm-usage`.
- **Revisit when:** a second app needs the same quotas, or provider fallback plus circuit breaking (S2) makes the in-process state awkward across replicas.

## 2. pgvector in the main Postgres vs a dedicated vector DB
- **Problem:** similarity search over chunk embeddings, filtered by owner, status and embedding model.
- **Naive approach:** load all vectors and compute cosine in Node. The code already does this for dedup (`generate.ts`), which works at bank sizes of about 30.
- **Options:** A) in-process brute force; B) pgvector + HNSW in the same DB (`0001_init.sql:73`); C) Pinecone/Qdrant/etc.
- **Trade-offs:** B keeps chunks, ownership filters and vectors transactional in one store and one backup (`make backup`). But filtered ANN is post-filtered, so recall drops as other users' data grows (review finding 8). C filters well at scale, but means dual writes, consistency issues and another bill.
- **Choice:** B. **Failure modes:** silent recall loss under selective filters, and index build time on large re-embeds.
- **Tested by:** nothing (M1 adds offline ranking checks, not ANN checks). **Monitored by:** nothing. Add a "results returned < limit" counter.
- **Revisit when:** there are more than about 20 active libraries of comparable size, or per-user result counts drop. First try `hnsw.ef_search`, iterative scans, or partial indexes per user.

## 3. Mock-first LLM provider
- **Problem:** develop and test a product whose every flow calls paid, non-deterministic APIs.
- **Options:** A) real APIs in dev with a low budget; B) recorded fixtures (VCR-style); C) a heuristic mock that "behaves sensibly" (`providers/mock.ts`: keyword-overlap mapping and grading).
- **Trade-offs:** C makes the entire app usable offline and deterministic (why these labs exist), but it models no latency, truncation, rate limits, refusals or reordering, and it routes on prompt wording. B gives realistic shapes for exactly the failures that matter, but goes stale.
- **Choice:** C only. **Failure modes:** INC-001 (no latency → no reordering) and INC-002 (no truncation) were invisible to the mock.
- **Revisit:** now. Keep C for the dev UX, and add B (fixtures) + a scriptable `FakeProvider` for failure modes in tests.

## 4. LLM checks + learner self-grade for recall, instead of LLM-only grading
- **Problem:** grading free-text recall is cheap for a model, but models can be wrong, and grades drive FSRS scheduling.
- **Options:** A) LLM grade is final; B) self-grade only (Anki); C) LLM provisional grade, then the learner self-grades, with a `disagreed` flag (`study/attempts.ts` two-step).
- **Trade-offs:** C costs one extra click, but keeps the learner in control, degrades gracefully when the LLM fails (`llmGrade = null`), and produces a free **online eval signal** (the disagreement rate).
- **Choice:** C. **Failure mode:** production modalities (design, behavioral, code review) don't use it, so they are LLM-only (J3, S1).
- **Revisit when:** disagreement rate is tracked per grader version. It is the best drift detector the app already has.

## 5. Global item bank per topic vs per-user banks
- **Problem:** item generation costs money. Many users study the same taxonomy.
- **Options:** A) global bank (current: `items` has no owner); B) per-user banks; C) shared curated/ungrounded items plus private grounded items.
- **Trade-offs:** A amortises cost and makes the simulator's pool larger, but leaks private sources across users and turns injection into a multi-user attack (INC-004). B is the simplest isolation, but duplicates cost. C combines both, with a migration.
- **Choice made:** A. It is implicit, probably because v1 was designed for one owner.
- **Revisit:** before inviting anyone (S3).
