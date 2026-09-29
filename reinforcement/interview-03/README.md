# 09. ShipShape / buildermentor: interview preparation

A learning application retrieves source material and validates generated practice items. Explain the distinction between valid structure, authorized grounding, factual quality, and provider usage. Describe fixture evidence separately from live-model behavior.

This is an additive third block. Keep the [original foundations](../README.md) and [second practice block](../expansion-02/README.md). This block focuses on explaining, implementing, testing, and defending decisions under interview conditions. The scenarios are synthetic practice cases anchored to the source map, not claims of newly discovered application bugs.

## Start with one interview round

| Round | Practice | Timebox |
|---|---|---|
| 1 | [JavaScript reasoning and live coding](rounds/01-javascript.md) | 30 min per case |
| 2 | [React component and interaction interview](rounds/02-react.md) | 35 min per case |
| 3 | [TypeScript, schemas, and public contracts](rounds/03-typescript.md) | 25 min per case |
| 4 | [Asynchronous JavaScript and API boundaries](rounds/04-async-api.md) | 30 min per case |
| 5 | [Debugging and test-design interview](rounds/05-debugging.md) | 35 min per case |
| 6 | [Junior system-design and data-model interview](rounds/06-design.md) | 40 min per case |
| 7 | [Code-review and take-home defense](rounds/07-review.md) | 30 min per case |
| 8 | [Project explanation and behavioral interview](rounds/08-behavioral.md) | 25 min per case |

Each round has six project scenarios. That makes **48 scenario/round combinations**, not 48 unrelated production incidents. Revisit the same situation from different engineering roles: an algorithm can be correct while its UI ownership, API scope, or verification claim is wrong. Interviewer guidance is kept in a separate folder; close it until after your attempt.

Use the [coding challenge](coding/README.md), [study plan](STUDY-PLAN.md), [project defense](PROJECT-DEFENSE.md), and [scorecard](SCORECARD.md). The three complete mocks are [frontend](mocks/frontend.md), [full stack](mocks/full-stack.md), and [project defense](mocks/project-defense.md). The [all-project interview route](<../../../opusorganize/junior-reinforcement/interview-03/README.md>) explains how to choose projects without trying to finish everything in one sitting.

## Six scenarios

1. **JSON parses but the answer is missing:** A generated question has valid JSON syntax but references a correct option ID that does not exist in its options.
2. **Grounding references an unauthorized chunk:** An item cites a source identifier outside the caller’s authorized retrieval set. The text may look plausible.
3. **A score rewards duplicate retrievals:** An evaluation counts the same relevant chunk several times because it appears repeatedly in the retrieved list.
4. **Two requests spend the same remaining budget:** Two generation requests independently read the same available allowance and both reserve it.
5. **A model returns duplicate option IDs:** Two option IDs differ only by whitespace before normalization. A uniqueness check happens too early.
6. **A generation spinner has no terminal path:** The provider rejects a request, but the UI keeps a pending flag because cleanup only occurs after success.

## Actual source to inspect

- [apps/api/src/rag/retrieve.ts](<../../apps/api/src/rag/retrieve.ts>)
- [apps/api/test/ingest-retrieval.test.ts](<../../apps/api/test/ingest-retrieval.test.ts>)
- [apps/web/src/pages/SimRunner.tsx](<../../apps/web/src/pages/SimRunner.tsx>)
- [apps/api/src/llm/callLlm.ts](<../../apps/api/src/llm/callLlm.ts>)
- [training/README.md](<../../training/README.md>)

Read current symbols and callers before attributing a guarantee to the application. A lab fixture may introduce an explicit version, policy, or field that the app does not have. The local Node challenge verifies its written teaching contract only. React sketches, TypeScript/JSDoc sketches, database plans, and browser claims require their own checks.

The intended audience is a junior software engineer practicing fundamentals and project explanations. Scoring is educational and is not an employer's hiring rubric or a guarantee of interview outcomes. Personal mastery starts **not assessed**.
