# INC-002 answer: usage overwritten across retries + escalating max_tokens

**Verification status: RUN-VERIFIED** with a fake provider (`setProvider`) that returns truncated JSON twice, then valid JSON:
- branch: 3 provider calls, `maxTokens` 8000 → 16000 → 32000, billed in/out 18000/24000, **recorded 9000/8000**. Test fails.
- main: 2 calls, recorded = billed (9000/16000). Test passes (the call then fails with `InvalidJsonError`, which is the old behaviour).

## Root cause, ranked
1. **Usage overwrite** in `apps/api/src/llm/callLlm.ts`: `usage = { in: res.usage.in, out: res.usage.out }`. The PR's reasoning ("the second attempt's input already includes the first") is half right for *input*: each attempt re-sends the history. It is wrong as accounting, because **every attempt is billed separately**. Attempt 3 is billed for its own input (which includes turns 1–2) *and* attempts 1 and 2 were billed too. Output tokens from attempts 1–2 vanish entirely. With truncation retries, the discarded outputs are the biggest numbers (8k, 16k, 32k).
2. **Escalating `max_tokens`** (`baseMaxTokens * 2 ** attempt`, ceiling 32k) with **4 attempts**. `generateItems` passes `maxTokens: 8000`, so worst case per call is 8k+16k+32k+32k = 88k output tokens, about $1.32 on the strong tier ($15/Mtok), for items worth cents. If truncation is caused by `count` being too large, doubling the budget just produces a longer truncated answer.
3. **Multiplied by pg-boss:** `generate-items` has `retryLimit: 3` (`jobs/boss.ts`). A call that still ends `InvalidJsonError` fails the job, so the whole thing runs up to 4 times: 16 billed attempts per topic-modality.
4. Hidden multiplier to mention: `new Anthropic({ apiKey })` in `providers/anthropic.ts` uses the SDK default `maxRetries` (2) on 429/5xx. Those retries are invisible to `llm_calls` entirely.

## Why the budget never fired
`wouldExceedBudget` (`llm/budget.ts`) compares `todaysSpendUsd` with `dailyBudgetUsd`. `todaysSpendUsd` is a cached `sum(cost_usd)` from `llm_calls`, incremented by `addToSpendCache(userId, cost)`, and `cost` is computed from the undercounted usage. The guard is only as honest as the ledger. Two other weaknesses: the check runs **once before** the loop, so a single call can overshoot by its entire retry chain. And the cache only increments if an entry exists (`addToSpendCache` ignores misses), then refreshes hourly.

## Plausibility check (question 1)
Recorded 21.9k output at ~100 tok/s ≈ 220 s, but the latency is 468 s. So roughly 26k *more* tokens were generated than recorded, which is about the 8k + 16k of two earlier truncated attempts. Latency is measured wall-clock across the loop, so it tells the truth that usage hides. Cross-checking two independent signals is how you catch a lying metric.

## Fix
```ts
usage = { in: usage.in + res.usage.in, out: usage.out + res.usage.out }; // every attempt is billed
```
Plus:
- Record `attempts` (count) in `llm_calls`, or better, one row per provider call with a shared `call_group_id`. The raw log should keep the whole conversation, not just `lastRaw`.
- Keep corrective retries at 1. If you escalate at all, escalate once and only when `stop_reason === "max_tokens"` (the provider has to return it; today `LlmCompleteResult` drops it). Otherwise **reduce `count`** and ask for fewer items.
- Pre-flight budget reservation: before each attempt, check `spend + estimate(maxTokens) <= budget` (ladder M3).
- Make `InvalidJsonError` non-retryable at the job level (fail fast into a dead-letter state), and set `maxRetries` explicitly on the SDK client.

## Regression test
`test/call-llm-usage.test.ts`: fake provider as above. `vi.mock` `db/client` to capture the inserted row and `llm/budget` to allow. Assert `requestTokens`/`responseTokens` equal the sum over all fake calls, and assert the number of provider calls ≤ 2. (`_answers/regression-tests/inc002-usage-accounting.test.ts`, run on both branches.)

## Postmortem (model)
- **Impact:** about $160 unbudgeted spend over 3 days. The per-user guardrail was ineffective for 3 days.
- **Detection:** external (provider console alert), because internal cost telemetry was derived from the buggy code path.
- **Lesson:** the component that spends money must not also be the only witness to how much it spent. Reconcile daily against the provider's usage report.
- **Actions:** sum fix + test. Reconciliation job that compares the provider usage API with `sum(cost_usd)` and alerts at ±10%. Per-call attempt count. Retry policy doc: which errors retry, where, and how many times, across SDK, `callLlm` and pg-boss (see M4).
