# ShipShape STAR stories (complete these after doing the work)

Fill in each skeleton **with your own numbers** from the exercises. Where you didn't do the work, leave the story blank: an invented story fails the first follow-up.

## 1. Debugging: "retrieval got worse, and nothing was red" (INC-001)
- **S:** RAG study app. Users reported citations unrelated to the question, but only for big books. There were no errors.
- **T:** find the cause, repair the data, and prevent the class of bug.
- **A:** (your diagnostic path: why the correct `chunk_topics` pointed away from the chunker and LLM; the one-query proof, re-embed a chunk and compare cosine; the order-preserving fix; which sources you re-embedded and why only those)
- **R:** (recall@5 on your M1 golden set before, broken and after; cost of the repair)
- **Follow-ups to prepare:** Why didn't tests catch it? What eval would? What else in the codebase zips by index?

## 2. Trade-off: the budget as a ceiling vs a check (M3)
- **S:** each user had a daily LLM budget checked before each call, with concurrent calls and a cached ledger.
- **T:** make overshoot bounded without making the app refuse normal use.
- **A:** (reserve/settle design, the atomicity choice (advisory lock vs conditional UPDATE), the TTL for crashed workers, the pessimism per purpose)
- **R:** (overshoot in your concurrency test before and after; how much earlier "budget exhausted" now appears)
- **Follow-ups:** Why not Redis? What happens if the worker dies mid-call? Is `maxTokens × price` too pessimistic?

## 3. Incident: the invoice was 4× our own number (INC-002)
- **S:** after a "fix invalid JSON" PR, the provider console showed 4× the spend ShipShape recorded. The budget never tripped.
- **T:** find the gap and restore a trustworthy ledger.
- **A:** (how latency vs recorded tokens exposed the lie; the three multiplying layers (SDK, callLlm, pg-boss); the sum fix; the reconciliation job)
- **R:** (the $ gap; what you now alert on)
- **Follow-ups:** Who should own cost truth, the app or the provider? How do you reconcile?

## 4. Security: one user's upload became everyone's question (INC-004 / S3)
- **S:** a hidden-text PDF plus a prompt refactor produced questions telling users to visit a website, and they were served to a user who never uploaded anything.
- **T:** contain it, then design defenses before opening to 30 users.
- **A:** (containment order; why isolation, not prompt wording, was the primary fix; the output guard and its fixtures; the migration plan)
- **R:** (items retired; guard catch rate on your attack fixtures; false positives on legitimate material)
- **Follow-ups:** Why isn't "tell the model not to follow instructions" a control? What about a real textbook chapter on prompt injection?

## 5. Agent caught / agent-introduced bug (agentic M4)
- **S:** I used an implementer agent and an adversarial reviewer to add timeouts and a retry policy.
- **T:** ship it without multiplying spend or losing failures.
- **A:** (what the implementer got wrong first, e.g. `Promise.race`, unbounded SDK retries; what the reviewer caught; what *you* caught that both agents missed)
- **R:** (worst-case requests per job before and after, e.g. 72 → your number; test evidence)
- **Follow-ups:** How do you verify agent output you don't fully understand? What would you never delegate?
