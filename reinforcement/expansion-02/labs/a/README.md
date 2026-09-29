# Lab A: Validate a small generated MCQ

Practice runtime validation of relationships, not just primitive field types.

## Exact teaching contract

Export `validateMcq(value,allowedSourceIds)`. Require a non-null object, nonempty trimmed string stem, 2–4 options, and each option to have nonempty trimmed string id/text. Normalized option IDs must be unique. correctOptionId must be a string whose trim matches an option ID. sourceIds must be an array of strings, each exactly present in the supplied allowed string array; deduplicate references preserving order. Return only `{stem,options,correctOptionId,sourceIds}` with normalized strings. Any violation throws TypeError. Do not mutate input. Factual correctness and source authorization are not established here.

## Work the examples before the implementation

Create independent cases for duplicate IDs after trim, a missing correct ID, and an out-of-set source. Then create a factually wrong question that still passes the structural contract.

Read `check.mjs`, write expected results for two cases, and then run it. The starter deliberately throws `Not implemented`. Implement `exercise.mjs` yourself and keep the supplied assertions unchanged. Add one test for an edge that is not already asserted, then demonstrate a plausible wrong implementation fails it.

From this lab directory:

```powershell
node --test check.mjs
```

The file is explicitly named `check.mjs` rather than a test/spec filename so conventional app test discovery does not collect an unfinished teaching exercise. There is no npm install, database, network, paid model, or payment call. These are small JavaScript models; types and application integration are separate practice tasks.

## Connect the model to the application

Compare with the real shared MCQ payload and generation schema. Use an authorized grounding set from the actual retrieval boundary and retain a separate quality evaluation.

Record what is simplified: input validation already assumed, event ordering promised by the caller, a missing persistence layer, or an injected clock. A passing model is useful only when you can name the guarantee the real app still needs.

After your own attempt, read [the reasoning guide](../../_answers/GUIDE.md). The separate reference is checked with:

```powershell
node check.mjs --reference
```

This second command verifies the author's answer, not your solution. If your solution differs but meets every stated contract, compare invariants and failure cases instead of matching lines. Save the failing output, corrected output, your extra assertion, and a short explanation of why the correction is sufficient for this model.
