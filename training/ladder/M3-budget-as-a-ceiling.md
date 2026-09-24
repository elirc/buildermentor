# M3: Make the daily LLM budget a real ceiling

**Context.** `wouldExceedBudget(userId)` (`llm/budget.ts`) compares a cached `sum(cost_usd)` for today with `settings.dailyLlmBudgetUsd` (default $3). It runs **once**, at the top of `callLlm`, *before* the call's cost is known. `stepMapTopics` runs 4 mapping calls concurrently (`ingest/pipeline.ts`), each passing the check independently. A 600-page book means ~2,300 `topic_map` calls. `addToSpendCache` ignores cache misses, and the cache lives 1 h per process. Measured on this repo's pricing table, one `gen_design` call on the strong tier with `maxTokens: 8000` can cost up to $0.12 in output alone, and a corrective retry doubles that.

**Ticket.**
> The daily budget must be a hard ceiling with bounded overshoot: at most one in-flight call's worst-case cost per worker.
> - Before each provider request, **reserve** `estimate = inTokens(prompt) × priceIn + maxTokens × priceOut` atomically in Postgres. Refuse if `spent + reserved + estimate > budget`.
> - After the response, **settle**: replace the reservation with the actual cost. On error, release the reservation (but record what was billed).
> - Reservations older than 15 minutes expire. A crashed worker must not lock a user out.
> - `/api/llm-usage` shows `reservedUsd` separately.

**Constraints.**
- Atomic across processes: no in-memory cache as the source of truth. A single SQL statement or a transaction with `SELECT … FOR UPDATE` on a per-user row. Justify the choice.
- The corrective retry reserves again (it's a new billed request).
- Token estimate without a tokenizer dependency: chars/4 is acceptable if you state the error bound. For the paid path, the Anthropic count-tokens endpoint is also acceptable, but not in tests.
- Keep `BudgetExceededError` → HTTP 402 (`server.ts`).

**Definition of done.** A pure `canReserve(state, estimate)` has unit tests. A concurrency test runs 20 parallel `callLlm` with a fake provider and a fake, serialized "DB" and asserts overshoot ≤ one estimate. The mapping step still completes when the budget is ample.

**Explain before touching.**
1. Draw the race: two workers, spend $2.95, budget $3.00, each call costs $0.04. What does today's code allow? What does yours allow?
2. Is `maxTokens × priceOut` too pessimistic for `topic_map` (`maxTokens: 500`) vs `gen_code_review` (`8000`)? What happens to UX if the estimate is 10× the real cost?
3. Which curriculum page covers the check-then-act race here (`apprenticeship/curriculum/03-concurrency-races.md`), and what is *different* about money reserved for a call that may take 3 minutes?
4. Where should the embedding cost from J2 go: reserved, or counted after the fact?

Answer: `training/_answers/M3.md`
