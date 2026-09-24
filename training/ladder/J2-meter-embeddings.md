# J2: Meter embedding calls in `llm_calls`

**Context.** Every chat completion goes through `callLlm`, which writes an `llm_calls` row with tokens and cost. Embeddings don't: `embedTexts` (`apps/api/src/llm/embeddings.ts`) calls Voyage directly. It is used by ingest (`stepEmbed`), re-embedding (`scripts/reembed.ts`), retrieval queries (`rag/retrieve.ts`), item dedup (`items/generate.ts`) and sentence highlighting on every wrong answer (`rag/highlight.ts`). `GET /api/llm-usage` (`routes/dashboard.ts`) and the daily budget (`llm/budget.ts`) therefore ignore all of it. `pricing.ts` already has `voyage-3-lite: { in: 0.02 }`.

**Ticket.**
> Embedding usage must appear in `/api/llm-usage` (purpose `embed`), attributed to the user whose action caused it, and count toward that user's daily budget.

**Constraints.**
- `llm_calls.purpose` and `tier` are `text` with a check constraint on `tier` only (`0001_init.sql`). Decide the `tier` value, and whether you need a migration (and if so, make it additive).
- Don't write one row per 128-text batch for a 5,000-chunk book. Decide the granularity and justify it.
- Voyage's response includes `usage.total_tokens`. The mock must return a plausible token count (chars / 4) so tests can assert on it.
- `embedTexts` currently has no `userId`. Adding a required parameter touches every caller. List them before changing the signature.

**Definition of done.**
- A unit test with `db` mocked asserts that one `llm_calls` row with `purpose: "embed"`, token count and cost is written for an `embedTexts` call with a userId.
- `highlightRanges` and query-time `retrieve` are metered or explicitly excluded, with a one-line justification in the PR description.
- `/api/llm-usage.byPurpose` includes `embed` (show the SQL is unchanged, or say why it needed to change).

**Explain before touching.**
1. Which callers have a user in scope and which don't (`scripts/reembed.ts`)? What should `userId` be for the CLI?
2. Should embedding calls be *blocked* by the budget, or only *counted*? What breaks for the learner if `retrieve` throws `BudgetExceededError` in the middle of `submitAttempt` (via `citationsForItem`)?
3. What is the cost of a 612-page book at voyage-3-lite prices? Estimate from `TARGET_TOKENS` in `rag/chunker.ts`. Is metering worth a DB write per batch?
4. What test proves you didn't double-count when `generateItems` both retrieves and dedups?

<details><summary>Hints</summary>

- An optional `ctx?: { userId: string | null; purpose: string }` parameter avoids a big-bang signature change.
- Aggregate one row per `embedTexts` call, not per batch.
</details>

Answer: `training/_answers/J2.md`
