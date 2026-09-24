# S1: Eval-gated release for prompt changes

**Scenario.** ShipShape now has 30 users. In a single month, three prompt changes caused incidents: INC-003's schema loosening, INC-004's move of grounding into the system prompt, and a grading prompt tweak that quietly made `grade_design` two points more generous (nobody noticed for two weeks, and mastery tiers inflated). The owner wants the next change to `llm/prompts/*.ts` to be *released* rather than merged: measured offline, compared with the current version, then rolled out gradually with a way back.

**Your deliverable.** A design doc (≤ 2 pages) at `training/ladder/S1-design.md`, covering:
1. **Eval suites per purpose**, and where their data comes from. For `gen_*`: schema-valid rate, semantic-valid rate (J1), grounding rate (claims supported by provided chunks), dedup rate, injection resistance (INC-004 fixtures). For `grade_*`: agreement with a labelled set of learner answers (who labels them? how many do you need to detect a 0.5-point drift?). For `topic_map`: precision and recall vs a hand-labelled chunk→topic set.
2. **Offline vs online.** What can run in CI with recorded responses (deterministic, free) vs what needs live model calls (a nightly job with a hard $ cap). How do you keep recorded fixtures from going stale?
3. **The gate.** Thresholds, the comparison method (paired, same inputs, same seed/temperature 0 where possible), what counts as a regression, and who can override.
4. **Rollout.** Prompt versions (M2) as a flag, per-user or per-percentage assignment, online metrics (invalid_json rate, grader-vs-self-grade disagreement from `attempts.feedback.disagreed`, learner "report item"), automatic rollback criteria.
5. **What changes in the code.** Name the files: where a version is selected, how `callLlm` records it, how items remember which version generated them (`items.generation_call_id`).

**Constraints.** Budget for live evals is $20/month. There is one engineer (you). Nothing may make real API calls in CI.

**Pressure questions** (answer at the end of the doc):
- Model-graded evals (LLM-as-judge) are cheap. When do they lie? How would you detect a judge that drifted with a model upgrade?
- The grading prompt affects stored `attempts.grade` → FSRS state → mastery tiers. If a new grader is 10 % more lenient, do you re-grade history? What would you tell users?
- Provider silently updates `claude-3-5-haiku-latest` (an alias in `env.ts`). Is that a "prompt change"? How does your gate catch it?

Answer (reference design + rubric): `training/_answers/S1.md`
