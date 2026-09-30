# ShipShape

A mastery-tracking study engine for junior software engineers leveling up to mid/senior and preparing for interviews. Built per the ShipShape Design Doc & Build Specification v1.0.

- **Recognition → recall → production** tiers with mastery gates per subtopic
- **FSRS-style spaced repetition** (target retention 0.90) with confident-wrong penalties
- **Upload sources** (PDF/EPUB/DOCX/MD/TXT/URL) → chunked, embedded, mapped onto a built-in 8-track skill taxonomy
- **LLM-generated item banks** (MCQ, recall, system design, behavioral STAR, code review, code reading) with RAG grounding + provenance
- **Review citations**: every wrong answer links to the exact passage in your library
- **Interview-loop simulator** with timed blocks and a hire-signal debrief
- **Cost guardrails**: per-day LLM budget, full call audit log, graceful degradation

## Quick start

Prereqs: Node 22, pnpm 9, Docker (for Postgres 16 + pgvector).

```sh
cp .env.example .env        # defaults work for local dev (mock LLM provider)
make dev                    # docker compose up db → install → migrate → seed → run both apps
```

- Web: http://localhost:5173 (Vite proxies `/api` to the API)
- API: http://127.0.0.1:3001

The **first registered user becomes the owner** and needs no invite code. The owner mints invite codes in Settings.

By default `LLM_PROVIDER=mock` and `EMBEDDING_PROVIDER=mock`: a deterministic, keyword-heuristic provider that makes every flow (generation, grading, mapping, citations, debriefs) work offline at $0. Set real providers for production use:

```
LLM_PROVIDER=anthropic
LLM_FAST_MODEL=claude-3-5-haiku-latest
LLM_STRONG_MODEL=claude-sonnet-4-20250514
ANTHROPIC_API_KEY=sk-ant-...
EMBEDDING_PROVIDER=voyage
EMBEDDING_MODEL=voyage-3-lite
EMBEDDING_DIM=1024
VOYAGE_API_KEY=...
```

If you change embedding models after ingesting sources, run `pnpm --filter @shipshape/api reembed`.

## Env vars

| Var | Default | Notes |
|---|---|---|
| `DATABASE_URL` | `postgres://shipshape:shipshape@localhost:5439/shipshape` | pgvector required |
| `SESSION_SECRET` | dev value | set a real 32+ char secret in prod |
| `PORT` | 3001 | API port |
| `DATA_DIR` | `./data` | originals, extracted markdown, LLM raw logs |
| `LLM_PROVIDER` | `mock` | `anthropic` \| `openai` (stub) \| `mock` |
| `LLM_FAST_MODEL` / `LLM_STRONG_MODEL` | haiku / sonnet | tier routing per spec §7.2 |
| `EMBEDDING_PROVIDER` / `EMBEDDING_MODEL` / `EMBEDDING_DIM` | mock / voyage-3-lite / 1024 | dim applied at migration time |

## Commands

```sh
make dev          # full local stack
make test         # vitest unit suites (scheduler, gates, chunker, composer, buckets)
make backup       # pg_dump + data/ tarball into backups/ (7 kept)
make restore FILE=backups/shipshape-....sql
pnpm typecheck    # strict TS across all packages
pnpm db:migrate   # apply SQL migrations (apps/api/src/db/migrations)
pnpm db:seed      # idempotent taxonomy + builtin loop templates
```

## Architecture

pnpm monorepo:

- `packages/shared` — Zod schemas (item payloads, API types), seed taxonomy (8 tracks, ~135 subtopics with mid/senior expectations)
- `apps/api` — Fastify + Drizzle + pg-boss. Key dirs: `llm/` (provider layer, prompts, budget, audit), `rag/` (chunker, retrieval, highlighting), `ingest/` (parse→chunk→embed→map→propose pipeline), `scheduler/` (FSRS + mastery state machine), `study/` (composer, grading, attempts, simulator), `jobs/` (pg-boss queues: ingest, generate-items, grade-production, nightly)
- `apps/web` — React 18 + TanStack Router/Query + Tailwind SPA

Every LLM call flows through one `callLlm` wrapper: budget check → provider → JSON schema validation (1 corrective retry) → `llm_calls` audit row + raw request/response on disk (`data/llm/{date}/{id}.json`) — the hooks for the future eval harness (spec §13.1).

## Testing

- Unit: `pnpm --filter @shipshape/api test` — FSRS worked examples, gate transitions, chunker offset property tests (`extracted.md.slice(char_start, char_end) === content`), interleaving properties, grade bucketing.
- The mock provider doubles as the `MockProvider` for integration flows; real-provider smoke tests are gated behind setting `LLM_PROVIDER=anthropic`.
- E2E scaffold in `e2e/` (Playwright): `cd e2e && pnpm install && npx playwright install chromium && npx playwright test` with the dev stack running.

## Backups

`make backup` writes `backups/shipshape-<ts>.sql` (pg_dump) and `backups/data-<ts>.tar.gz` (uploads + LLM logs), keeping the last 7 of each. The nightly job also sweeps abandoned sessions, tops up item banks, and runs the mastery decay sweep at 03:00 UTC.

## Source-based improvement course

[Start the course](astraupskill/README.md). It complements the existing project and learning documentation with a focused trace, regression, and practice sequence.
