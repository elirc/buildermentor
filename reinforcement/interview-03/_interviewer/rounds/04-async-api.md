# Interviewer notes: ShipShape / buildermentor / Asynchronous JavaScript and API boundaries

Keep this file closed during a first attempt. Accept behaviorally correct alternatives that satisfy the declared contract. Source-grounded explanations and honest limitations matter more than matching these words. Return to the [candidate round](../../rounds/04-async-api.md) to run a new attempt.

## How to evaluate this round

A good answer distinguishes scheduling, response arrival, and authoritative completion. It does not infer that a timeout rolled back the server or that aborting a browser request erased an accepted operation. The candidate chooses an identity that matches the intended sharing or retry boundary, then checks that identity when applying results.

For shared in-flight work, ask what remains after failure. A cleanup path must not strand later callers behind a settled rejected promise unless retaining failures is an explicit caching policy. For retries, ask which failures are eligible, how attempts are bounded, and whether repeating a mutation could duplicate an effect. Read retry policy and mutation idempotency are separate contracts.

Use a controlled schedule: launch A, launch B, resolve B, then resolve A. Require assertions about the accepted result and rejected stale work, not merely that both promises settled. Add the scope-switch or lost-response variation from the candidate's explanation. No arbitrary sleep is needed when the race is caused by an order the test can choose.

If the proposed answer needs an atomic database write, unique operation receipt, or authenticated event, make the candidate name that dependency rather than bury it inside a generic request helper. Junior success is a sound local timeline with a clearly identified external guarantee. Claims such as exactly once, safe retry, or cancellation must be narrowed to what the code and evidence actually establish.

## 09.4.1 — JSON parses but the answer is missing

### Expected project reasoning

**Invariant:** Relationships inside a payload need semantic validation after parsing.

Reject the item at the runtime boundary with a specific reason. A TypeScript type or JSON parser cannot establish cross-field membership. Factual correctness remains a separate check even after this relationship is valid.

**Plausible wrong approach:** Accept every object that JSON.parse returns.

Use the exact starting fixture from [the candidate round](../../rounds/04-async-api.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to authorized retrieval, runtime payload validation, and generation gateway and which belongs to the practice runner and generation status. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.


---

## 09.4.2 — Grounding references an unauthorized chunk

### Expected project reasoning

**Invariant:** Generated source references must stay within the authorized grounding boundary.

Reject or regenerate under the declared policy and investigate retrieval ownership separately. Membership in an allowed set does not itself establish that the cited text supports the answer.

**Plausible wrong approach:** Trust a source ID because it came from a model or appears in a citation field.

Use the exact starting fixture from [the candidate round](../../rounds/04-async-api.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to authorized retrieval, runtime payload validation, and generation gateway and which belongs to the practice runner and generation status. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.


---

## 09.4.3 — A score rewards duplicate retrievals

### Expected project reasoning

**Invariant:** Evaluation metrics require a stated identity and duplicate policy.

For the proposed distinct-item metric, deduplicate before counting hits and explain the denominator. State what the metric misses, including support quality and ranking sensitivity beyond the selected measure.

**Plausible wrong approach:** Increase precision by repeating one relevant item in the result list.

Use the exact starting fixture from [the candidate round](../../rounds/04-async-api.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to authorized retrieval, runtime payload validation, and generation gateway and which belongs to the practice runner and generation status. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.


---

## 09.4.4 — Two requests spend the same remaining budget

### Expected project reasoning

**Invariant:** Admission must account for outstanding reservations at an atomic boundary.

Only one thirty-unit reservation fits under this policy. A pure budget helper explains the arithmetic but needs real storage enforcement and a recovery policy for uncertain provider usage.

**Plausible wrong approach:** Check spent without counting held estimates or concurrent admissions.

Use the exact starting fixture from [the candidate round](../../rounds/04-async-api.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to authorized retrieval, runtime payload validation, and generation gateway and which belongs to the practice runner and generation status. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.


---

## 09.4.5 — A model returns duplicate option IDs

### Expected project reasoning

**Invariant:** Validate uniqueness on the representation that downstream consumers use.

Normalize according to the stated contract, then check uniqueness and correct-option membership. Retain fixtures where the raw strings differ but the normalized identities collide.

**Plausible wrong approach:** Check uniqueness before normalization and assume later trimming is harmless.

Use the exact starting fixture from [the candidate round](../../rounds/04-async-api.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to authorized retrieval, runtime payload validation, and generation gateway and which belongs to the practice runner and generation status. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.


---

## 09.4.6 — A generation spinner has no terminal path

### Expected project reasoning

**Invariant:** Every launched operation needs a visible terminal or explicitly uncertain outcome.

Handle rejection and cleanup while keeping retry identity and usage uncertainty separate. A failed visible generation can still require accounting reconciliation if an external provider performed work.

**Plausible wrong approach:** Set loading=false only after a successful parse.

Use the exact starting fixture from [the candidate round](../../rounds/04-async-api.md). Require the candidate to predict its outcome before discussing an abstract pattern. If they propose a different product policy, ask them to state it explicitly and show how the acceptance examples change; do not confuse a policy disagreement with a JavaScript error.

### Follow-up and calibration

Ask which responsibility belongs to authorized retrieval, runtime payload validation, and generation gateway and which belongs to the practice runner and generation status. Then remove one assumption the candidate relied on: validated input, stable identity, one caller, one process, or unchanged scope. Require an updated example, not a new collection of buzzwords.

Award 0 for an unsupported or incorrect answer, 1 for a correct explanation without a discriminating example, and 2 for a correct mechanism plus a counterexample and an appropriately scoped observation. Record separate scores for mechanism, contract, verification, and communication. Do not score an unrun browser or database check as observed evidence. The notes provide a reasoning direction, not a memorization script or a substitute for inspecting the repository.
