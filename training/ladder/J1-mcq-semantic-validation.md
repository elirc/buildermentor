# J1: Reject generated MCQs that are well-formed but wrong

**Context.** `generateItems` (`apps/api/src/items/generate.ts`) validates model output with `McqPayload` from `packages/shared/src/item-schemas.ts`. It checks shape: 4 options, and `id ∈ a|b|c|d`. It does not check meaning. A model can return four options that are all `id: "a"`, or a `correctOption` that isn't among the option ids, or `sourceChunkIds` it invented. Each of these passes, lands in the bank, and grades learners wrongly forever.

**Ticket.**
> As the owner, I want generated MCQs that can't be graded correctly to be rejected at generation time, so learners never see a question whose "correct" answer is impossible.
> - Option ids must be exactly `{a, b, c, d}` (unique).
> - `correctOption` must be one of them.
> - Option texts must be distinct (case- and whitespace-insensitive).
> - `sourceChunkIds` that weren't in the grounding set are dropped (already done). Log how many were dropped.

**Constraints.**
- Put the rule in `packages/shared` (web and api share it). Use Zod `.superRefine`. Don't write a hand-rolled validator.
- Keep the shape of the stored `payload`, because existing rows must still parse.
- Don't make real LLM calls. Tests use recorded JSON fixtures in `apps/api/test/fixtures/llm/`.

**Definition of done.**
- The unit test file `packages/shared` or `apps/api/test/mcq-validation.test.ts` has at least 5 fixture cases: valid, duplicate ids, correct not in ids, duplicate texts, and one near-miss that *should* pass (for example options that differ only in code formatting).
- The mock provider's `genMcq` output still passes. Prove it with a test that runs `MockProvider.complete` for a gen_mcq prompt and parses the output.
- `pnpm --filter @shipshape/api test` and `typecheck` are green.

**Explain before touching** (write your answers first):
1. `McqPayload` is used in at least three places. List them. Which of them would start *rejecting* data if you tighten the schema, and what happens to already-stored items at those call sites?
2. Should the refinement live on `McqPayload` itself or on a generation-only schema? Argue both sides with the call sites from Q1.
3. When the refinement fails inside `callLlm`, what happens next? Trace it: a corrective retry with the issues text, then either success or `InvalidJsonError`. Then what does the pg-boss job do?
4. What does the model see in the corrective message, and is that enough for it to fix a duplicate-id error?

<details><summary>Hints</summary>

- `grep -rn "McqPayload" apps packages`
- The read path is `submitAttempt` in `study/attempts.ts`. Think about INC-003 before tightening a schema that is used on read.
</details>

Answer: `training/_answers/J1.md`
