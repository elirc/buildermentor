# Isolated lab: Score one retrieval result with explicit conventions

This is a small executable model, deliberately separate from the application. It uses Node's built-in test runner and has no package install, service, database, network call, or paid API dependency. It is JavaScript so you can focus on behavior first; the transfer task connects it back to this repository's JS/TS code.

## Contract

Implement `scoreRetrieval({expected, predicted, k})`.

- expected and predicted are arrays of string chunk IDs. expected is treated as a set. Deduplicate predicted while preserving rank, then take the first k unique IDs.
- k must be an integer 1–100; reject otherwise with RangeError.
- Return `{selected, hits, precision, recall, reciprocalRank}`. hits counts selected IDs in the expected set.
- precision is hits / selected.length, or 0 when selected is empty. recall is hits / expected-set-size, or null for an empty expected set.
- reciprocalRank is 1 divided by the one-based rank of the first relevant selected ID, or 0 if none. No rounding is performed.
- Never mutate input arrays. This evaluates retrieval IDs only, not generated text, permissions, billing, or live provider quality.

## Work sequence

1. Read `lab/contract-check.mjs`. Predict the output of two cases on paper before editing anything.
2. Run the command below. The checked-in starter throws `Not implemented`; this first failure is intentional.
3. Implement only `lab/exercise.mjs`. Keep the tests unchanged until the supplied contract passes.
4. Add one test from your own boundary case. Explain which plausible wrong implementation it rejects.
5. Change one line of your implementation to a plausible mistake and show a test turns red. Undo only that experimental change.
6. Write down the distinction between this pure model and the real app boundary. Continue to [transfer](03-transfer.md).

From this pack's directory:

```powershell
node --test lab/contract-check.mjs
```

Or from the repository root, use `reinforcement/lab/contract-check.mjs` in that command.
Node 22.16.0 was available during authoring; no dependencies are needed for these `.mjs` files.

## Debugging prompts

- Did duplicates inflate hits or consume rank slots despite the stated policy?
- Did you compute recall with the number retrieved instead of the number relevant?
- Did an empty denominator produce NaN or a misleading perfect score?
- Did you score a relevant result that appears only after the top-k boundary?

## Completion evidence

Record the input, expected result, actual result, and the first place they diverge. A passing test with an assertion deleted does not count. Leave the app's source untouched while solving this lab.

After your attempt, compare [the reasoning guide](_answers/GUIDE.md). The separate reference implementation is checked with:

```powershell
node lab/contract-check.mjs --reference
```

That command exercises the answer, not your solution. It is for comparison after the attempt and for validating the teaching material.
