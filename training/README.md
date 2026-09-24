# ShipShape training lab (B04: AI-backend engineering)

ShipShape is the portfolio's **LLM lab**. It has one LLM gateway (`apps/api/src/llm/callLlm.ts`), RAG over uploaded books (`rag/`, `ingest/`), LLM item generation and grading with Zod validation, a per-user cost budget, and pg-boss jobs. Everything runs offline on the mock provider. **Nothing here ever calls a real API.** Tests use `setProvider(fake)`, `vi.mock` and recorded JSON fixtures.

Answers are sealed in `_answers/`. Don't open them until you've written your own.

## Contents
| Folder | What | Time |
|---|---|---|
| `review/` | 60-min blind review of the AI backend → `COMPARE.md` (23 model findings in `_answers/review.md`) | 1.5 h |
| `incidents/` | 5 incidents, each on a branch `training/incidents/NNN-slug` | 4–5 h |
| `ladder/` | 3 junior, 4 mid and 3 senior tickets, each with "explain before touching" questions | ~40 h |
| `navigation/` | architecture with 3 traced flows, first-change primer, 5 "Why?" trade-offs, a change request | 2 h |
| `agentic/` | M4 via implementer + adversarial reviewer, and the ShipShape verification checklist | 3–4 h |
| `interview/` | 5 STAR skeletons, 20 technical questions, system design at 5,000 learners, mock defense script, 25 flashcards | 3 h + practice |

**Total: about 55–60 hours.**

## Incident branches
| # | Branch | Symptom |
|---|---|---|
| 001 | `training/incidents/001-embed-batch-order` | citations unrelated to the question, only for big books; nothing red |
| 002 | `training/incidents/002-llm-retry-usage` | provider invoice 4× ShipShape's own cost ledger; budget never trips |
| 003 | `training/incidents/003-loose-gen-schema` | study submits fail with "validation" 400s nobody sent; job failures dropped to zero |
| 004 | `training/incidents/004-grounding-in-system` | an MCQ tells a learner to visit a website; she never uploaded that material |
| 005 | `training/incidents/005-genjob-expiry` | item banks 3× over target, jobs "failed", spend doubled |

To work an incident without disturbing `main` or the owner's uncommitted files:
```
git -C C:\Users\Owner\Desktop\buildermentor worktree add ..\bm-inc-001 training/incidents/001-embed-batch-order
```
Read the brief, diagnose, and write your root cause **before** `git diff main training/incidents/001-embed-batch-order`.

## Suggested order
1. `navigation/FIRST_CHANGE.md` and `navigation/ARCHITECTURE.md` (orientation)
2. `review/EXERCISE.md` → `COMPARE.md`
3. INC-003 → INC-001 → INC-002 (structured output, retrieval, cost)
4. Ladder J1 → J3 → J2
5. INC-004 → INC-005 (security, jobs)
6. Ladder M1 → M2 → M4 (M4 via `agentic/WORKFLOW.md`) → M3
7. Ladder S3 → S1 → S2
8. `navigation/TRADEOFFS.md` + `CHANGE_REQUEST.md`
9. `interview/`: fill in `PROJECT_STORIES.md` last, from what you actually did

## Concept pages (central curriculum, don't duplicate)
- `apprenticeship/curriculum/05-verify-before-trust.md`: the agentic checklists
- `apprenticeship/curriculum/03-concurrency-races.md`: M3's budget race, INC-005's check-then-act
- `apprenticeship/curriculum/02-idempotency.md`: INC-005's fix
- `apprenticeship/curriculum/07-zero-downtime-migrations.md`: S3's `items.owner_user_id` migration
- `apprenticeship/curriculum/09-telemetry-correctness.md`: INC-002 (a ledger that lies)

## Running things
- `pnpm --filter @shipshape/api test` (about 60 s here) and `pnpm --filter @shipshape/api typecheck`
- Postgres (pgvector, port 5439) is only needed for INC-005's pg-boss repro and optional DB work: `docker compose up -d db`. Stop it afterwards.
- Don't touch the owner's uncommitted work: `README.md`, `apps/api/src/rag/retrieve.ts`, `apps/api/test/ingest-retrieval.test.ts`, `apps/api/test/fixtures/`, `astraupskill/`.
