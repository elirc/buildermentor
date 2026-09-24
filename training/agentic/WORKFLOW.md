# Agentic exercise: ship M4 (retry policy + timeouts) with an implementer and an adversarial reviewer

Why M4: it is exactly the kind of change agents get *plausibly* wrong. They add a `Promise.race` timeout (which cancels nothing), wrap everything in retries (which multiplies spend), and write tests against a mock that can't hang. You own the spec; the agents do the typing.

## Step 0: you, no agent (45 min)
Write `training/agentic/M4-spec.md`:
- The policy table from the M4 ticket, filled in by you (error class × layer → retries).
- The exact function signatures you want: `callLlm(opts & { signal?, deadlineMs? })`, the error classes, and the job wrapper.
- **Invariants the tests must prove.** At minimum:
  - (a) total provider requests per error class ≤ your table;
  - (b) an aborted call makes no further provider requests and writes an `llm_calls` row with the billed usage;
  - (c) the simulator never scores an ungraded attempt as 0;
  - (d) `BudgetExceededError` is never retried by pg-boss.
- Out of scope: provider fallback (S2), budget reservation (M3).

## Step 1: implementer agent
Run a fresh session (Claude Code, Opus) in a worktree:
```
git -C C:\Users\Owner\Desktop\buildermentor worktree add ..\bm-m4 -b training/m4-retry-policy main
```
Prompt: *"Implement training/agentic/M4-spec.md in this repo. Use only the fake provider (setProvider) and vi.mock for db. Never set LLM_PROVIDER=anthropic. Don't touch rag/retrieve.ts. Run `pnpm --filter @shipshape/api test` and `typecheck` and paste the output. List every file you changed and why."*

## Step 2: adversarial reviewer (a different model if available; otherwise a fresh session with no implementer context)
Give it: the spec, `git diff main...training/m4-retry-policy`, and this instruction:
> You are reviewing for **correctness, failure handling, cost, tests and architecture only**. Ignore style and naming. For each finding give: file:line, the failing scenario as a concrete sequence ("provider hangs 200 s → …"), severity, and the test that would prove it. Specifically check: Does the AbortSignal reach `client.messages.create`? Are SDK retries now bounded? Is usage from aborted or failed attempts still recorded? Can any error still be retried by both callLlm and pg-boss? Do the tests use fake timers or real sleeps? Is there any path where `grade: 0` from a pending attempt reaches `perBlockScores`?

## Step 3: revision
Paste the reviewer's findings to the implementer. It must either fix each one or rebut it with evidence (a test or a line reference). No silent drops.

## Step 4: verification (you)
Run the checklist in `VERIFY_AI_OUTPUT.md`. Record the output of each item in `training/agentic/M4-verification.md`.

## Step 5: your explanation (graded)
Write ≤ 300 words in `training/agentic/M4-explanation.md`: what changed, the worst-case request count before vs after (with the multiplication), and one thing the reviewer caught that you would have missed. Give it to the reviewer model with the rubric in `training/_answers/agentic.md` and ask for a score. Only then open the rubric yourself.

Clean up: `git -C C:\Users\Owner\Desktop\buildermentor worktree remove ..\bm-m4` (keep the branch).
