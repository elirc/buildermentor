# Lab B: Reserve, settle, and cancel a synthetic budget

Practice accounting transitions before discussing atomic storage and external provider bills.

## Exact teaching contract

Export `reserve(state,id,estimate)`, `settle(state,id,actual)`, and `cancel(state,id)`. State is validated `{cap,spent,reservations}` with nonnegative integer units; reservations maps IDs to estimates. Numeric arguments must be nonnegative safe integers or throw RangeError; aggregate arithmetic is assumed safe for this lab. reserve returns `{status:'duplicate'|'denied'|'reserved',state}`; duplicates/denials preserve state identity. Admit only when estimate<=cap-spent-sum(reservations). settle/cancel reject unknown IDs with RangeError and return a new state without that reservation. Settle adds actual even when it exceeds estimate/cap; cancel adds no spend. Never mutate input. This model has no atomic database or crash reconciliation.

## Work the examples before the implementation

Cap100/spent20: reserve50 twice under different IDs; then settle the first with actual90. Predict every outcome and the remaining capacity, including an over-cap result.

Read `check.mjs`, write expected results for two cases, and then run it. The starter deliberately throws `Not implemented`. Implement `exercise.mjs` yourself and keep the supplied assertions unchanged. Add one test for an edge that is not already asserted, then demonstrate a plausible wrong implementation fails it.

From this lab directory:

```powershell
node --test check.mjs
```

The file is explicitly named `check.mjs` rather than a test/spec filename so conventional app test discovery does not collect an unfinished teaching exercise. There is no npm install, database, network, paid model, or payment call. These are small JavaScript models; types and application integration are separate practice tasks.

## Connect the model to the application

Locate the gateway and authoritative usage store. Write a concurrent integration test for admission and a recovery plan for an external request whose bill is not yet known.

Record what is simplified: input validation already assumed, event ordering promised by the caller, a missing persistence layer, or an injected clock. A passing model is useful only when you can name the guarantee the real app still needs.

After your own attempt, read [the reasoning guide](../../_answers/GUIDE.md). The separate reference is checked with:

```powershell
node check.mjs --reference
```

This second command verifies the author's answer, not your solution. If your solution differs but meets every stated contract, compare invariants and failure cases instead of matching lines. Save the failing output, corrected output, your extra assertion, and a short explanation of why the correction is sufficient for this model.
