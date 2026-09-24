# M4: One retry policy, real timeouts, honest job failures

**Context.** Retries live in three layers that don't know about each other:
- The Anthropic SDK client (`providers/anthropic.ts`, `new Anthropic({ apiKey })`) uses the 0.32.1 defaults: `maxRetries = 2`, `timeout = 600000` ms (see `node_modules/@anthropic-ai/sdk/core.js:124`).
- `callLlm` makes 1 corrective retry on schema failure.
- pg-boss uses `retryLimit: 3, retryBackoff: true` on **every** queue (`jobs/boss.ts`), including for `BudgetExceededError` and `InvalidJsonError`.

Meanwhile `gradeLoopAndDebrief` (`study/simulator.ts`) *swallows* grading errors: the attempt stays `grade = 0, pending`, and the job completes. `composeSession`'s "20s budget" (`study/composer.ts`) doesn't bound a single `generateItems` call.

**Ticket.**
> Write down and implement one retry and timeout policy for LLM work.
> 1. A table in `apps/api/src/llm/POLICY.md`: rows are error classes (timeout, 429, 529/overloaded, 5xx, 400, schema-invalid, budget), columns are the layer (SDK, `callLlm`, job) with the retry count and backoff each gets. Total attempts per row must be ≤ 4.
> 2. Timeouts: an `AbortSignal` through `callLlm` → `provider.complete`. Per-purpose deadlines (e.g. grading in the request path 20 s, generation in jobs 150 s). The SDK gets `maxRetries` set explicitly.
> 3. Error taxonomy: `LlmTimeoutError`, `LlmRateLimitedError`, `LlmProviderError`, plus the existing `InvalidJsonError` and `BudgetExceededError`, each with `retryable: boolean`. Job handlers finish non-retryable failures **without** throwing, recording the outcome in a table the owner can see (a dead letter).
> 4. Fallback: grading in the request path falls back from the strong tier to the fast tier once on timeout/529, and says so in `llm_calls`. The simulator marks ungraded attempts `grading_failed`, excludes them from `perBlockScores`, and the job fails (so pg-boss retries) if any remain.

**Constraints.** Fake provider only (`setProvider`): script it to hang, throw a `status: 529`, throw a `status: 400`, or return truncated JSON. Use Vitest fake timers for the deadlines.

**Definition of done.** Table-driven tests: one per policy row asserting attempts made and the final error class. A simulator test proves a provider outage produces "not graded" rather than 0 points. The `composeSession` deadline is enforced inside the call.

**Explain before touching.**
1. Count the worst-case provider requests for one `generate-items` job today. Show the multiplication.
2. Why is `BudgetExceededError` the worst possible thing to retry with backoff at 03:00 UTC?
3. `Promise.race` with a timer doesn't cancel anything (see INC-005). What *does* cancel an in-flight Anthropic request?
4. For fallback-to-fast-tier grading: what should happen to the grade's comparability with strong-tier grades? Record it, hide it, or refuse it?

Answer: `training/_answers/M4.md`
