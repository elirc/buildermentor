# J3: Don't let the grader invent found issues (plus an eval case)

**Context.** Code-review items (`CodeReviewPayload`) have 2–4 `seededIssues`. `gradeCodeReviewAnswer` (`apps/api/src/study/grading.ts`) asks the model which issues the learner found, then recomputes `totalPoints = found.length*2 + tonePoints - falsePositives.length`. It trusts `found` completely. If the model lists 5 "found" issues for a 3-issue snippet, or lists an issue at a line with no seeded issue, the learner scores above the maximum and `bucketScore` saturates to 1, which feeds mastery gates.

**Ticket.**
> Grading must never award credit for issues that aren't seeded. Add a deterministic reconciliation step after the model responds, and an eval case that proves it.
> - Each `found` entry must match a seeded issue: same line ±1, **or** description overlap above a threshold you choose.
> - Each seeded issue can be credited at most once.
> - Unmatched `found` entries are dropped and logged, never credited.

**Constraints.**
- Pure function: `reconcileFound(seeded, found) → { credited, dropped }`, unit-testable with no mocks.
- The eval case lives beside the unit tests as a **recorded grader response** fixture (`test/fixtures/llm/grade_code_review_hallucinated.json`), and runs through `gradeCodeReviewAnswer` with a fake provider set via `setProvider`.
- No real API calls.

**Definition of done.**
- Unit tests: exact line match, off-by-one line, description-only match, duplicate credit attempt, and hallucinated line. Each asserts credited/dropped.
- The eval test asserts `grade ≤ 1`, `totalPoints ≤ maxPoints` and that the dropped count is logged.
- `apps/api/test/grading-buckets.test.ts` is still green.

**Explain before touching.**
1. `found`, `missed` and `falsePositives` are all model output. Which of these can you verify deterministically from `payload`, and which only the model can judge?
2. The mock provider's `gradeCodeReview` uses word overlap ≥ 0.25. Should your reconciliation reuse that overlap function? What is the risk of your "deterministic check" being the same heuristic as the thing it checks?
3. Where does the recomputed grade go afterwards (`attempts.grade`, `applyMemoryUpdate`, `updateMastery`)? What is the blast radius of an inflated grade?
4. How would you know in production how often the grader hallucinates? Name the field or metric.

Answer: `training/_answers/J3.md`
