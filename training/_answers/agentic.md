# Rubric: M4 agentic exercise (for the reviewer model grading your explanation)

Score each 0–2. Pass = 9/12, with no 0 on rows 1–3.

| # | Criterion | 2 points | 0 points |
|---|---|---|---|
| 1 | Worst-case request math | before: SDK 3 × callLlm 2 × 3 modalities × pg-boss 4 = 72 per job run chain; after: a number derived from their own table | "fewer retries now" |
| 2 | Cancellation mechanism | names the signal threaded to `messages.create` and what happens to usage on abort | says "added a timeout" |
| 3 | Non-retryable errors | explains why budget and schema errors complete the job with a recorded outcome, and where that outcome is visible | no distinction between error classes |
| 4 | Simulator honesty | ungraded ≠ 0; states how perBlockScores and the debrief treat pending attempts | not mentioned |
| 5 | Reviewer value | one concrete catch (file:line + scenario) they would have missed | generic "reviewer was helpful" |
| 6 | Verification evidence | test counts before and after, a fake that really hangs (fake timers), the `git status` check | "tests pass" |

Common agent mistakes to look for in the diff (reviewer should flag them):
- `Promise.race([call, sleep(ms)])` with no abort.
- Retrying inside `callLlm` on `status >= 400`, which includes 400 invalid requests.
- The SDK client still constructed with defaults (`maxRetries` 2, 10-minute timeout).
- The job wrapper swallows *all* errors, which turns the bug from "retry storm" into "silent loss".
- Tests that `vi.advanceTimersByTime` without `vi.useFakeTimers()`, so they pass by accident.
- Changing `rag/retrieve.ts` (the owner's uncommitted work).
