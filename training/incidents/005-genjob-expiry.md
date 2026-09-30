# INC-005 — Item banks overfilled, jobs "failed", spend doubled

**Branch:** `training/incidents/005-genjob-expiry` · **Severity:** SEV-3 · **Time box:** 45 min

## What on-call sees

The owner's Monday check of the pg-boss tables:
```
select name, state, count(*) from pgboss.job
where created_on > now() - interval '3 days' group by 1,2 order by 1,2;

 name            | state     | count
 generate-items  | completed |   212
 generate-items  | failed    |    41     <- was 0–2 per week
 ingest          | completed |    12
 nightly         | completed |     3
```

The `output` of a failed job:
```json
{ "message": "handler execution exceeded 90000ms", "name": "Error", "stack": "Error: handler execution exceeded 90000ms\n    at …pg-boss/src/manager.js…" }
```

The failures are **all** for subtopics whose `production_modality` is `system_design` or `code_review`. Yet those banks are *over*-full:
```
select topic_id, modality, count(*) from items where status='active'
and topic_id in ('sd.caching.invalidation','sd.queues.backpressure') group by 1,2;

 topic_id                 | modality        | count   (target)
 sd.caching.invalidation  | mcq             |   36    (12)
 sd.caching.invalidation  | recall          |   24    (8)
 sd.caching.invalidation  | system_design   |    9    (3)
 sd.queues.backpressure   | system_design   |   12    (3)
```
Learners are reporting "the same design question three times with a different product name".

`llm_calls` for `gen_design` last week: 31 calls, p50 latency 71 s, p95 118 s. This week: 124 calls, same latency. The daily budget tripped for two users on Sunday, which had never happened before.

The API log shows overlapping handlers for the same job id (pino, trimmed):
```
03:00:41 worker generate-items job=8812 topic=sd.queues.backpressure start
03:02:11 pg-boss job=8812 failed: handler execution exceeded 90000ms  (retry 1/3 in 30s)
03:02:41 worker generate-items job=8812 topic=sd.queues.backpressure start
03:03:02 items inserted topic=sd.queues.backpressure modality=system_design n=3
03:04:11 pg-boss job=8812 failed: handler execution exceeded 90000ms  (retry 2/3 in 60s)
```

The suspect PR (merged last Thursday): *"jobs: fail hung generate-items workers fast (expireInSeconds 90)"*. Diff: `git diff main training/incidents/005-genjob-expiry`.

## Your job

1. Explain the log line at 03:03:02: which run of job 8812 inserted those items, if the job had already "failed" at 03:02:11?
2. Read `node_modules/pg-boss/src/manager.js` (installed version 10.4.2; look for `resolveWithinSeconds`). What does pg-boss do to your handler when a job expires? What does it *not* do?
3. Why does the bank overfill even though `topUpBank` (`apps/api/src/items/generate.ts`) checks `have >= target` before generating?
4. Fix it properly. Changing a number is not enough: make the handler cancellable or idempotent, or both, and make the duplicate harmless.
5. Say how you would detect "handler still running after its job was failed" in production.

Sealed answer: `training/_answers/incident-005.md`. To reproduce, you need a Postgres for pg-boss (`docker compose up -d db`). A 40-line script with a sleeping handler and a small `expireInSeconds` is enough. Write it yourself before reading the answer.
