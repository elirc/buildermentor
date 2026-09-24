# ShipShape architecture, reconstructed from evidence

Commit 98aca37. Paths are relative to the repo root. Where something is unverified, it says so.

## System context
A single-owner, invite-based study engine. A browser SPA (`apps/web`, Vite, React 18, TanStack Router + Query) talks to one Fastify API process (`apps/api`, port 3001, `src/index.ts`). That process also hosts the **pg-boss workers** (`startWorkers()` in `src/index.ts` → `src/jobs/boss.ts`): API and workers share one process and one pool. The single datastore is Postgres 16 with pgvector (docker-compose, port 5439). pg-boss keeps its queue in schema `pgboss` in the same database. Files live on local disk under `DATA_DIR` (`src/env.ts`): uploads in `data/sources/<id>/`, raw LLM logs in `data/llm/<day>/`. External dependencies: Anthropic (chat, `src/llm/providers/anthropic.ts`) and Voyage (embeddings, `src/llm/embeddings.ts`). Both are optional: `LLM_PROVIDER=mock` / `EMBEDDING_PROVIDER=mock` is the **default** in `env.ts`.

## Components
| Component | Files | Responsibility |
|---|---|---|
| HTTP routes | `src/routes/*.ts`, `src/server.ts` | auth cookie → `req.user`, CSRF header check, Zod parsing, error mapping (402 budget, 502 invalid LLM JSON, 400 Zod) |
| Ingest | `src/ingest/parse.ts`, `pipeline.ts`, `kmeans.ts` | file/URL → markdown → chunks → embeddings → LLM topic mapping → node proposals; a status machine on `sources.status` |
| RAG | `src/rag/chunker.ts`, `retrieve.ts`, `highlight.ts` | heading-aware exact-slice chunks; pgvector cosine retrieval with topic boost; sentence highlight |
| LLM gateway | `src/llm/callLlm.ts`, `budget.ts`, `pricing.ts`, `types.ts`, `providers/*`, `prompts/*` | **every** chat call: budget pre-check, provider call, JSON salvage + Zod + 1 corrective retry, `llm_calls` audit row, raw log |
| Item bank | `src/items/generate.ts` | grounded generation per (topic, modality), embedding dedup, bank top-up targets |
| Study | `src/study/composer.ts`, `attempts.ts`, `grading.ts`, `citations.ts`, `mastery-service.ts`, `simulator.ts`; `src/scheduler/fsrs.ts`, `mastery.ts` | session composition + interleave, grading (deterministic MCQ, LLM-assisted recall/production), FSRS memory, mastery gates, interview-loop simulator + debrief |
| Jobs | `src/jobs/boss.ts` | queues `ingest`, `generate-items`, `grade-production`, `nightly` (cron `0 3 * * *` UTC) |
| Shared contracts | `packages/shared/src/item-schemas.ts`, `api-types.ts`, `seed/taxonomy.json` | Zod payload schemas used by both apps; the 183-node taxonomy |

## Flow 1: upload → ready source → item bank
1. `POST /api/sources` (`routes/sources.ts:17`) streams the multipart file to `data/sources/<id>/original.<ext>`, inserts `sources(status='parsing')`, and calls `enqueueIngest` (`jobs/boss.ts`).
2. The worker runs `runIngestPipeline` (`ingest/pipeline.ts`), a **resumable status machine**. It re-reads `sources.status` before each step:
   - `stepParse`: `extractToMarkdown` → `extracted.md`.
   - `stepChunk`: `chunkMarkdown`, delete + insert chunks in batches of 500, max 5,000.
   - `stepEmbed`: `embedTexts` in 128-text batches, one `UPDATE` per chunk.
   - `stepMapTopics`: one `callLlm('topic_map')` per chunk, 4 concurrent. Skips chunks already mapped, and swallows invalid JSON except budget errors.
   - `stepProposeNodes`: k-means over unmapped embeddings → `propose_node` → `node_proposals`, then `status='ready'`.
3. Back in the worker (`boss.ts`): for each distinct `chunk_topics.topic_id` of the source, `send('generate-items', {userId, topicId})` → `topUpBank` → `generateItems` per modality under target (`BANK_DEPTH`).

## Flow 2: answering a recall card
1. `POST /api/study-sessions` → `composeSession` (`study/composer.ts`): due items, new items by tier, interleave. On shortfall it runs a **synchronous** `generateItems` inside the request ("20s budget").
2. `POST /api/study-sessions/:id/attempts` (`routes/study.ts:66`) → `submitAttempt` (`study/attempts.ts`):
   - `RecallPayload.parse`
   - `gradeRecallAnswer` → `callLlm('grade_recall', temperature 0)`. On any error, `llmGrade = null` (degrades to self-grade).
   - Insert the attempt with a provisional grade and return `pending: true` plus the model answer.
3. `POST /api/attempts/:id/self-grade` → `applySelfGrade`: final grade (self-grade vs LLM grade, `disagreed` flag), then `applyMemoryUpdate` (FSRS `review`) and `updateMastery` (gates).
4. A wrong MCQ goes through `citationsForItem` (`study/citations.ts`): provenance chunks the user owns, else `retrieve` fallback (`related: true`), plus `highlightRanges`.

## Flow 3: simulator loop → async debrief
1. `POST /api/simulator/start` → `startSimulator` (`study/simulator.ts`) → `pickBlockItems` per template block.
2. Production answers are stored with `grade: 0, feedback: {pending: true}` (`deferProductionGrading`).
3. `POST /api/simulator/:id/finish` → `enqueueLoopGrading` → worker `gradeLoopAndDebrief`: grades pending attempts (errors caught per attempt), then `callLlm('debrief')` (on failure it falls back to a canned debrief), then upserts `loop_debriefs` and marks the session completed.
4. The web polls `GET /api/simulator/:id/debrief` until `status: "ready"`.

## Data model (the parts that matter for AI work)
- `sources(user_id, status, embedding_model)` → `chunks(source_id, ordinal, content, heading_path, page_number, char_start/end, embedding vector(1024))`, HNSW cosine index (`db/migrations/0001_init.sql:73`).
- `chunk_topics(chunk_id, topic_id, confidence)` is model output.
- `items(topic_id, modality, tier, difficulty, payload jsonb, source_chunk_ids uuid[], stem_embedding, status, generation_call_id)` has **no owner**: it is a global bank.
- `item_memory(user_id, item_id)` holds FSRS state. `attempts(user_id, item_id, grade, feedback jsonb, grading_call_id)`. `mastery_states(user_id, topic_id, tier, …)`.
- `llm_calls(user_id, purpose, tier, model, prompt_template_version, tokens, cost_usd, latency_ms, status, raw_response_path)` is the only LLM observability store.
- Schema truth: the **SQL migration** is applied (`db/migrate.ts`). `db/schema.ts` is the Drizzle mirror, and they drift (index names, vector dimension from env).

## Dependency boundaries
- Every chat completion goes through `callLlm`. `grep -rn "complete(" apps/api/src` shows only `callLlm.ts` calls `provider.complete`. Embeddings bypass it (`embeddings.ts` is called directly from five places).
- `packages/shared` has no runtime dependency on the API. The web imports only types and schemas.
- The provider interface is `LlmProvider` (`llm/types.ts`): `complete`, `embed`. The mock implements both. Anthropic implements only `complete`, and OpenAI is a stub.

## Test strategy
`apps/api/test/*.test.ts`: 30 committed Vitest unit tests. They cover pure logic only: FSRS worked examples, mastery gates, the chunker's exact-slice property, the interleave property, score bucketing. Nothing covers the LLM gateway, jobs, routes or DB. `e2e/tests/golden-path.spec.ts` is a Playwright golden path against a running stack in mock mode, not run in CI. CI (`.github/workflows/ci.yml`) runs typecheck → migrate+seed against a pgvector service → unit tests → web build. (On this machine: 38 tests pass in ~64 s, 30 committed + 8 from the uncommitted `ingest-retrieval.test.ts`, and `tsc --noEmit` is clean.)

## Build / deploy
There is no deploy target in the repo. `Makefile` covers dev, docker compose and backups (`make backup`: pg_dump + tar of `data/`). The API runs via `tsx` (no build step; `build` = `tsc --noEmit`). UNKNOWN: any production hosting. The README describes local use only.
