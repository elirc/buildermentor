# INC-003 — Study sessions break on "validation" errors nobody sent

**Branch:** `training/incidents/003-loose-gen-schema` · **Severity:** SEV-3, trending to SEV-2 · **Time box:** 45 min

## What on-call sees

No alert fired: the 5xx rate is flat at 0.1 %. The owner noticed it while studying:

> "Clicked an answer on a code-reading MCQ and got a red toast: *validation: options: Array must contain exactly 4 element(s)*. Skipped it. Two items later, a recall card showed *validation: keyPoints: Array must contain at least 2 element(s)* when I submitted. Every session now has one or two of these."

Fastify access log, last 24 h, `POST /api/study-sessions/:id/attempts`:
```
status | count | share
200    | 1,284 | 93.8 %
400    |    85 |  6.2 %     <- was 0.3 % last week (typos in free-text answers are not validated, so what is 400ing?)
500    |     1 |  0.1 %
```

Every 400 has `error.code = "validation"`. They cluster on a small set of item ids, and each id fails for every user who is served it:
```
item_id   | modality          | topic_id                      | created_at  | generation_call_id | 400s
5b0e…     | code_reading_mcq  | db.indexes.composite          | 09-14 03:04 | 7f21…              | 19
c9a2…     | recall            | sd.caching.invalidation       | 09-14 03:06 | 0d3e…              | 14
e41f…     | system_design     | sd.queues.backpressure        | 09-15 03:02 | 2aa9…              | 11
```

pg-boss: `generate-items` has 0 failed jobs this week (last week: 23 failed with `InvalidJsonError`). The owner had read that as good news.

`llm_calls` for purpose `gen_*`: `invalid_json` rate fell from 6.1 % to 0.0 % after Friday's deploy.

The suspect PR (merged Friday): *"gen: don't discard a whole paid batch when one item is malformed"*. Diff: `git diff main training/incidents/003-loose-gen-schema`.

## Your job

1. Two dashboards "improved" after the deploy (failed jobs and `invalid_json` rate) and one got worse. Explain why all three moves have the same cause.
2. Explain why this shows up as **400 validation** and not 500, which file makes that choice, and why that classification hides the incident from on-call.
3. Fix the code so the PR keeps its good intent (don't throw away the N-1 good items) without letting a bad item into the bank.
4. Decide what to do with the poisoned rows already in `items`, and with learners' `attempts` and `item_memory` rows that point at them.
5. Write the regression test using a recorded model-output fixture (a batch with one malformed item). No real API calls.

Sealed answer: `training/_answers/incident-003.md`.
