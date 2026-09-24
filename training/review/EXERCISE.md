# Blind review: ShipShape's AI backend (60 minutes)

You are the new staff engineer. The owner wants to open ShipShape to 30 invited study partners next month, and each will upload their own books and notes. Review the repo as it is on `main` (98aca37) before that happens.

**Scope, in priority order**
1. `apps/api/src/llm/` covers `callLlm.ts`, `budget.ts`, `pricing.ts`, `embeddings.ts`, `providers/*` and `prompts/*`.
2. `apps/api/src/rag/` and `apps/api/src/ingest/`.
3. `apps/api/src/items/generate.ts`, `apps/api/src/jobs/boss.ts`, `apps/api/src/study/{attempts,grading,citations,simulator,composer}.ts`.
4. `apps/api/src/db/schema.ts` against `db/migrations/0001_init.sql`, `server.ts`, `env.ts`, `apps/api/test/`.

**Rules**
- Timebox: 60 minutes. Don't run anything, just read. If you want a Postgres, you can't have one (Docker is down).
- Don't open `training/_answers/`.
- Write findings to `training/review/MY_FINDINGS.md` using this format:

```
### [SEV] Title (one line)
Where: path:line (or function)
What happens: the concrete failure, including who is hurt and how often
Why it matters in production (30 invited users, real Anthropic + Voyage keys):
Fix sketch (one or two lines):
AI-smell? yes/no, and which one
```

SEV = CRITICAL / HIGH / MEDIUM / LOW. Rank by production severity: data confidentiality and money first, then correctness, then failure handling, then operability, tests and maintainability.

**Prompts to keep you honest** (not hints about specific bugs)
- For every string that goes into a prompt, what is its trust level, and who wrote it?
- For every LLM call, where are its timeout, its retry count, its cost ceiling and its failure outcome? Count the retries across *all* layers.
- For every table, whose data is it? Can user B ever read something derived from user A's upload?
- What does the mock provider make impossible to observe in tests?
- Which comments or docs claim behaviour the code doesn't have?

When you finish, fill in `COMPARE.md`, then open `training/_answers/review.md`.
