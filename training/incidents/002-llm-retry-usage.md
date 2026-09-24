# INC-002 — Provider invoice is 4× what ShipShape thinks it spent

**Branch:** `training/incidents/002-llm-retry-usage` · **Severity:** SEV-2 (money, guardrail bypassed) · **Time box:** 60 min

## What on-call sees

The monthly Anthropic console alert fired: **"Spend this month: $212.40 (limit alert: $150)."** ShipShape's own numbers disagree:

```
GET /api/llm-usage  (owner account)
{ "today": { "calls": 61,  "costUsd": 1.94 },
  "month": { "calls": 1702, "costUsd": 49.87 },
  "byPurpose": [ { "purpose": "gen_code_review", "calls": 88, "costUsd": 14.02 },
                 { "purpose": "gen_design",      "calls": 97, "costUsd": 12.66 }, … ] }
```

The per-user daily budget (`settings.dailyLlmBudgetUsd = 3`) has never tripped. `llm_calls` has **zero** `over_budget` rows since the 9th.

Anthropic console, usage by day, vs ShipShape `sum(cost_usd)` by day:
```
day    | console $ | llm_calls $ | ratio
09-08  |   2.10    |   2.05      | 1.02
09-09  |   6.95    |   2.31      | 3.0     <- deploy of PR #41 at 09:14
09-10  |   9.80    |   2.27      | 4.3
09-11  |  11.40    |   2.61      | 4.4
```

A sample of `llm_calls` rows after the deploy (`status`, tokens, cost):
```
purpose          status  request_tokens  response_tokens  cost_usd   latency_ms
gen_code_review  ok          14180           21904         0.371      468200
gen_design       ok          12977           30112         0.491      391000
gen_mcq          ok           6240            7911         0.037      141200
grade_design     ok           2410             390         0.013        4100
```
The raw log for the first row (`data/llm/2026-09-10/<callId>.json`) holds the original system and user prompt, **one** valid response, and a `usage` block equal to the row. Nothing in it looks wrong.

The suspect PR #41 (merged 09-09): *"llm: fix invalid_json on long generations"*. The description says it (a) escalates `max_tokens` on each corrective attempt, (b) allows up to 3 corrective retries instead of 1, and (c) "fixes double counting of usage across attempts". Diff: `git diff main training/incidents/002-llm-retry-usage`.

## Your job

1. Before opening the diff, use the sample rows to estimate whether they are plausible. At roughly 100 output tokens/s, what do latency ≈ 468 s and response_tokens ≈ 21.9k tell you about how many attempts happened?
2. Find the root cause of the gap between the invoice and `llm_calls`. There may be more than one contributing change. Rank them.
3. Explain why the daily budget guard never fired, naming the exact functions involved.
4. Write the fix and a regression test using a **fake provider** (`setProvider` in `apps/api/src/llm/callLlm.ts`). No real API calls.
5. Decide whether the escalation idea in the PR is worth keeping. If yes, what guard rails must come with it?

Sealed answer: `training/_answers/incident-002.md`.
