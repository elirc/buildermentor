# INC-005 answer: job expiry fails the job but not the handler → overlapping duplicate generations

**Verification status: RUN-VERIFIED (mechanism).** I checked installed `pg-boss@10.4.2`, `node_modules/pg-boss/src/manager.js`:
- `resolveWithinSeconds` (≈ lines 20–33) races the handler with a timer and never cancels the handler.
- `onFetch` (≈ lines 212–216) calls `fail()` on timeout.

I then ran the real pg-boss against a throwaway Postgres 16 container. The option shape matched the branch, scaled down (`expireInSeconds: 3`, handler 8 s, `retryDelay: 1`). Result:
```
2.6s  handler start run=1 concurrent=1
6.7s  handler start run=2 concurrent=2      <- retry starts while run 1 is still working
10.6s items inserted run=1                  <- the "failed" run still writes
...   runs=4 inserts=4 maxConcurrentForOneJob=2, final state=failed "handler execution exceeded 3000ms"
```
The script is `training/_answers/inc005-pgboss-expiry.mjs`: point it at any throwaway Postgres. The full app path (`topUpBank` with a slow fake provider) was not run. The branch passes `tsc --noEmit`.

## What happened at 03:03:02 (question 1)
The **first** run of job 8812, started at 03:00:41, inserted those items. pg-boss marked the job failed at 03:02:11 and scheduled a retry, but the first handler's promise kept running: its `callLlm` for `gen_design` (p50 71 s, p95 118 s, and `topUpBank` does up to three modalities sequentially) was still in flight. It finished at 03:03:02 and inserted. Meanwhile the retry (03:02:41) started a *second* handler for the same topic. There is no cancellation, so "failed" means "pg-boss stopped waiting", not "the work stopped".

## What pg-boss does and doesn't do (question 2)
- **Does:** stop awaiting, mark the job failed (or retry), free the worker slot so it can fetch the next job.
- **Doesn't:** abort your handler, pass an `AbortSignal` to it, or prevent a retry from overlapping with the still-running original. So effective concurrency goes above the configured concurrency, and every orphaned handler keeps spending.

## Why the bank overfills despite `have >= target` (question 3)
`topUpBank` is check-then-act with no lock: it counts active items and then generates `need = target - have`. Two overlapping runs both read `have = 0` before either inserts, and each generates `need`. Dedup in `generateItems` compares against `existingVecs` loaded **before** its own LLM call, so it can't see the other run's inserts. And `DEDUP_SIM = 0.92` doesn't catch "same scenario, different product name" anyway. Three overlapping runs on a design topic give 9 design items. Each is billed, which is why `gen_design` calls went from 31 to 124 and budgets tripped.

## Fix (not just a number)
1. **Size the timeout to the work.** Set `expireInSeconds` above the realistic worst case: `(p99 per call) × (calls per job)`. Better, make jobs smaller: one job per (topic, modality), so each has one LLM call.
2. **Make the handler cancellable:** create an `AbortController` per job with its own deadline *shorter* than the expiry. Pass `signal` through `callLlm` → `provider.complete` (`client.messages.create(..., { signal, timeout })`). Check `signal.aborted` before every insert.
3. **Make duplicates harmless:** serialize per (topic, modality). Options: `singletonKey: \`${topicId}:${modality}\`` on `send` (pg-boss drops duplicates while one is queued/active), a `pg_advisory_xact_lock(hashtext(topic||modality))` around count+insert, or a count re-check inside a transaction right before inserting, trimming to `target - have_now`. The last one also bounds overfill from any cause.
4. Make the ingest fan-out (`boss.ts`, one `send` per grounded topic) use the same singleton key.
5. Cleanup: retire near-duplicates above target, oldest first, leaving items that have `attempts` untouched.

## Detecting "handler still running after its job failed" (question 5)
Log `job.id` + an attempt counter at handler start, and at every side-effect ("items inserted job=… run=…"). Alert when an insert is logged for a job whose state is `failed` or `retry`. A cheaper version: a metric of `items inserted by job id` > 1 run. Also chart `pgboss.job` failed-by-message, where "handler execution exceeded" is a distinct series from real errors. Most importantly, reconcile bank size vs target nightly: `count(active) > target × 1.5` is an invariant violation.

## Postmortem (model)
- **Trigger:** a timeout added to fix a hang without asking what the timeout *does* to in-flight work.
- **Latent:** unlocked check-then-act top-up, jobs too coarse (3 LLM calls each), no cancellation plumbing.
- **Lesson:** a queue timeout is a *visibility* timeout, not a kill switch. At-least-once delivery plus non-cancellable handlers means your handler must be idempotent. See curriculum/02-idempotency.md. Idempotency is not the new skill here; the LLM-specific part is that every duplicate costs money.
