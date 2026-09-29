# Timed coding challenge: Compute a distinct-item retrieval score

Timebox: 35 minutes, followed by a 10-minute explanation. This is a new standalone interview exercise for ShipShape / buildermentor. No package installation, server, database, account, or paid service is required. Inputs and behavior are synthetic; the function is not a production patch.

## Exact contract

Export `scoreRetrieval(retrieved, relevant, k)` from `exercise.mjs`.

Inputs are validated arrays of opaque string IDs. k must be a positive safe integer or throw RangeError. Deduplicate retrieved preserving first occurrence, then take at most k IDs as selected. Relevant is a set. hits counts selected relevant IDs. precision is hits/selected.length or zero when selected is empty; recall is hits/relevantSet.size or zero when no relevant IDs exist. Return {selected,hits,precision,recall}. No mutation. This explicit exercise metric differs from metrics that preserve duplicate slots or divide precision by k regardless of returned count.

## Candidate workflow

Use minutes 0–5 to clarify the contract and write two concrete examples. Use minutes 5–25 for a baseline implementation. Use minutes 25–35 for edge cases, mutation checks, and a complexity explanation. Read `check.mjs` without editing its assertions. The starter deliberately throws `Not implemented`.

From this directory:

```powershell
node --test check.mjs
```

Add one discriminating test of your own. Explain which plausible wrong implementation it rejects before running it. The supplied seven tests are a contract sample, not an exhaustive proof of all possible inputs. Validation preconditions are part of the contract; do not silently claim to handle arbitrary untrusted JSON unless you add and test that boundary.

## Interview follow-ups

1. Trace a duplicate or boundary input through each branch.
2. Identify which input determines time and working-space growth.
3. Explain whether ordering is a requirement or an implementation accident.
4. Show an unchanged input or unrelated record after the operation.
5. State what changes if another process performs the same work concurrently.
6. Sketch a TypeScript signature or the project's JSDoc equivalent without changing the runtime contract.
7. Name the real repository boundary that would need integration verification before adopting the model.

After your own attempt, use the [separate reasoning guide](../_interviewer/coding.md). The reference command checks the author's answer, not your solution:

```powershell
node check.mjs --reference
```

Keep your first failing result, added assertion, corrected result, and an honest note about help used. The filename `check.mjs` avoids conventional test/spec discovery patterns in application runners; invoke it explicitly as shown. This challenge has no React or TypeScript build step, so passing it does not validate a component or a type sketch.
