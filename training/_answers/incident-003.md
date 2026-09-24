# INC-003 answer: envelope-only schema lets malformed items into the shared bank

**Verification status: RUN-VERIFIED.** A recorded-fixture test (one valid MCQ, one 3-option MCQ, with `callLlm`, `db`, `retrieve` and `embeddings` mocked):
- branch: `inserted: 2`, and one row fails `McqPayload.safeParse`. Test fails.
- main: the whole batch is rejected (`inserted: 0`, and `callLlm` would have retried). The test passes, but the good item is lost too, which was the PR's real motivation.

## Root cause
`apps/api/src/items/generate.ts` (branch) replaced the five modality schemas (`McqPayload.extend(...)` etc.) with one envelope: `items: z.array(z.object({ sourceChunkIds }).passthrough())`. The comment claims "items are checked individually below", but the only check below is `if (!stem) continue;`. Nothing validates `options.length === 4`, `keyPoints.min(2)`, `rubric.min(4).max(6)`, or `seededIssues[].line` being an int. The PR description describes code that does not exist. That is a classic AI-authored-PR smell.

## Why three dashboards moved together (question 1)
The schema is what turns bad output into `InvalidJsonError`, so loosening it:
- takes `invalid_json` to 0% (nothing fails validation any more),
- takes failed `generate-items` jobs to 0 (no exception to fail the job),
- and moves the failure **downstream in time and ownership**, from a background job at 03:00 to a learner's click. `submitAttempt` (`study/attempts.ts`) calls `McqPayload.parse(payload)` / `RecallPayload.parse`, and the grading functions (`study/grading.ts`) call `DesignPayload.parse`.

Improving a metric by removing the check that produces it is the most common way LLM pipelines "get better" on dashboards.

## Why 400 and not 500 (question 2)
`server.ts` `setErrorHandler` maps **any** `ZodError` to `400 validation`. That assumes every ZodError comes from request input, and here it comes from our own stored data. Consequences: on-call alerts on 5xx and so ignores it; the message blames the client; and retries by the client can never succeed. Fix: only request parsing should produce 400. Parse request bodies with a helper that throws a `badRequest` ApiError, and let an internal ZodError become a 500 with `code: "corrupt_item"` plus the item id logged.

## Fix
Validate **per item**, keep the good ones, and account for the bad ones:
```ts
const Envelope = z.object({ items: z.array(z.unknown()) });
const itemSchema = payloadSchemaFor(opts.modality).extend({ sourceChunkIds: z.array(z.string()).default([]) });
for (const raw of data.items) {
  const parsed = itemSchema.safeParse(raw);
  if (!parsed.success) { rejected.push(parsed.error.issues.slice(0, 3)); continue; }
  …insert parsed.data…
}
if (rejected.length) log.warn({ callId, rejected: rejected.length }, "gen: dropped malformed items");
```
`payloadSchemaFor` already exists in `packages/shared/src/item-schemas.ts`. Record `items_rejected` on the `llm_calls` row (or in `input_summary`) so the reject rate becomes a quality metric per prompt version. Add semantic checks the type cannot express: `correctOption` must be one of the option ids, option ids must be unique, and `seededIssues[].line` must be ≤ the line count of `code`. Defense in depth at read time: `submitAttempt` should catch a payload parse failure, retire the item, and return a clear 500/409, instead of throwing the same error for every learner forever.

## Cleaning up (question 4)
- Find them: for each active item, run `payloadSchemaFor(modality).safeParse(payload)` in a one-off script. Retire failures (`status = 'retired'`) rather than delete, because `attempts.item_id` and `item_memory.item_id` cascade on delete, which would erase learners' history.
- Drop `item_memory` rows for retired items so they are never scheduled again. Leave `attempts` in place. The 400'd submissions were never stored (the parse threw before the insert), so no grades are corrupt.
- `topUpBank` counts only `status = 'active'`, so the nightly job refills the banks after retirement.

## Postmortem (model)
- **Detection gap:** internal data errors classified as client errors, and no alert on 4xx ratio per route.
- **Trigger:** schema loosened to reduce the failure rate. The reviewer trusted the PR description's "checked individually below".
- **Actions:** per-item validation + reject metric. ZodError classification fix. Payload validation at read with auto-retire. A test that feeds a recorded malformed batch through `generateItems` (below).

## Regression test
`test/generate-validation.test.ts`: mock `callLlm` to return a recorded batch with one 3-option MCQ. Mock `db` with a chainable fake (see `_answers/regression-tests/inc003-gen-schema.test.ts`) and capture inserts. Assert exactly 1 row is inserted and that it passes `McqPayload`.
