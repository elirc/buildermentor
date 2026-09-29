# ShipShape / buildermentor: Code-review and take-home defense

Work one case at a time in approximately 30 minutes. These are six distinct scenarios viewed through this interview round. Select a case you have not recently rehearsed. The [source map](../README.md), [scorecard](../SCORECARD.md), and [project defense](../PROJECT-DEFENSE.md) support your attempt. Afterward use the [separate interviewer notes](../_interviewer/rounds/07-review.md).

## How to run this round

Imagine a pull request claims to solve this case. Write a small deliberately flawed snippet in your practice notes using the tempting shortcut, then review it. Keep deliberate defects outside application code. The review must identify an input that fails, the user consequence, and the smallest contract-preserving change.

Separate correctness, compatibility, security or scope, test coverage, and style. Label a blocking issue with the violated invariant. Label an optional preference as a suggestion rather than presenting it as a defect. Check whether the patch changes a default, removes an assertion, or broadens access while apparently simplifying the code.

The interviewer will defend the patch with a passing happy-path test. Supply a counterexample and explain which layer should catch it. Then reverse roles: defend your own proposed change against a reviewer who prefers another valid implementation. Compare behavior and evidence rather than arguing that your code resembles a familiar pattern.

Deliver three review comments and a short PR description. Each comment should be actionable without rewriting the entire project. The description should lead with the concrete behavior change, identify focused validation, and leave unrun checks explicit.

## 09.7.1 — JSON parses but the answer is missing

**Scenario.** A generated question has valid JSON syntax but references a correct option ID that does not exist in its options.

**Starting fixture.** Options a,b; correctOptionId=c; otherwise valid fields.

Your user is a learner or content author; the affected surface is the practice runner and generation status. Keep authorized source set, generation identity, and usage budget visible in the model. The user-facing operation is to retrieve evidence and validate a generated item.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace authorized retrieval, runtime payload validation, and generation gateway. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 09.7.2 — Grounding references an unauthorized chunk

**Scenario.** An item cites a source identifier outside the caller’s authorized retrieval set. The text may look plausible.

**Starting fixture.** Allowed chunks s1,s2; generated references include s9.

Your user is a learner or content author; the affected surface is the practice runner and generation status. Keep authorized source set, generation identity, and usage budget visible in the model. The user-facing operation is to retrieve evidence and validate a generated item.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace authorized retrieval, runtime payload validation, and generation gateway. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 09.7.3 — A score rewards duplicate retrievals

**Scenario.** An evaluation counts the same relevant chunk several times because it appears repeatedly in the retrieved list.

**Starting fixture.** Retrieved [s1,s1,s2]; relevant set [s1,s3]; k=3.

Your user is a learner or content author; the affected surface is the practice runner and generation status. Keep authorized source set, generation identity, and usage budget visible in the model. The user-facing operation is to retrieve evidence and validate a generated item.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace authorized retrieval, runtime payload validation, and generation gateway. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 09.7.4 — Two requests spend the same remaining budget

**Scenario.** Two generation requests independently read the same available allowance and both reserve it.

**Starting fixture.** Cap100; spent60; requestA estimate30; requestB estimate30 concurrently.

Your user is a learner or content author; the affected surface is the practice runner and generation status. Keep authorized source set, generation identity, and usage budget visible in the model. The user-facing operation is to retrieve evidence and validate a generated item.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace authorized retrieval, runtime payload validation, and generation gateway. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 09.7.5 — A model returns duplicate option IDs

**Scenario.** Two option IDs differ only by whitespace before normalization. A uniqueness check happens too early.

**Starting fixture.** Options ids a and space-a-space; both trim to a.

Your user is a learner or content author; the affected surface is the practice runner and generation status. Keep authorized source set, generation identity, and usage budget visible in the model. The user-facing operation is to retrieve evidence and validate a generated item.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace authorized retrieval, runtime payload validation, and generation gateway. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 09.7.6 — A generation spinner has no terminal path

**Scenario.** The provider rejects a request, but the UI keeps a pending flag because cleanup only occurs after success.

**Starting fixture.** Generation starts; provider rejects; status remains pending.

Your user is a learner or content author; the affected surface is the practice runner and generation status. Keep authorized source set, generation identity, and usage budget visible in the model. The user-facing operation is to retrieve evidence and validate a generated item.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace authorized retrieval, runtime payload validation, and generation gateway. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.
