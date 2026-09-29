# ShipShape / buildermentor: Debugging and test-design interview

Work one case at a time in approximately 35 minutes. These are six distinct scenarios viewed through this interview round. Select a case you have not recently rehearsed. The [source map](../README.md), [scorecard](../SCORECARD.md), and [project defense](../PROJECT-DEFENSE.md) support your attempt. Afterward use the [separate interviewer notes](../_interviewer/rounds/05-debugging.md).

## How to run this round

Treat this case as a bug report whose mechanism has not yet been confirmed. Write two competing hypotheses and one observation that distinguishes them. Identify the first boundary you would inspect in the supplied source map. Avoid beginning with a broad rewrite or assuming the case describes a current production defect.

Build a minimal reproduction from the fixture. Preserve the exact input and the ordering of events. Record expected and observed behavior separately. If a necessary dependency is unavailable, specify the smallest integration setup and mark its runtime result pending; a proposed test is not a completed investigation.

The interviewer will offer a patch that makes the visible symptom disappear while leaving the invariant broken. Explain which assertion would reject that patch. Choose between a pure test, adapter test, component test, or database test based on the boundary under investigation, and identify one mock that would make the test uninformative.

Deliver a concise incident note: symptom, hypotheses, distinguishing observation, confirmed or unconfirmed cause, focused change, tests, and remaining risk. Include a before/after example and avoid claiming all adjacent behavior was verified by one focused check.

## 09.5.1 — JSON parses but the answer is missing

**Scenario.** A generated question has valid JSON syntax but references a correct option ID that does not exist in its options.

**Starting fixture.** Options a,b; correctOptionId=c; otherwise valid fields.

Your user is a learner or content author; the affected surface is the practice runner and generation status. Keep authorized source set, generation identity, and usage budget visible in the model. The user-facing operation is to retrieve evidence and validate a generated item.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace authorized retrieval, runtime payload validation, and generation gateway. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 09.5.2 — Grounding references an unauthorized chunk

**Scenario.** An item cites a source identifier outside the caller’s authorized retrieval set. The text may look plausible.

**Starting fixture.** Allowed chunks s1,s2; generated references include s9.

Your user is a learner or content author; the affected surface is the practice runner and generation status. Keep authorized source set, generation identity, and usage budget visible in the model. The user-facing operation is to retrieve evidence and validate a generated item.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace authorized retrieval, runtime payload validation, and generation gateway. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 09.5.3 — A score rewards duplicate retrievals

**Scenario.** An evaluation counts the same relevant chunk several times because it appears repeatedly in the retrieved list.

**Starting fixture.** Retrieved [s1,s1,s2]; relevant set [s1,s3]; k=3.

Your user is a learner or content author; the affected surface is the practice runner and generation status. Keep authorized source set, generation identity, and usage budget visible in the model. The user-facing operation is to retrieve evidence and validate a generated item.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace authorized retrieval, runtime payload validation, and generation gateway. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 09.5.4 — Two requests spend the same remaining budget

**Scenario.** Two generation requests independently read the same available allowance and both reserve it.

**Starting fixture.** Cap100; spent60; requestA estimate30; requestB estimate30 concurrently.

Your user is a learner or content author; the affected surface is the practice runner and generation status. Keep authorized source set, generation identity, and usage budget visible in the model. The user-facing operation is to retrieve evidence and validate a generated item.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace authorized retrieval, runtime payload validation, and generation gateway. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 09.5.5 — A model returns duplicate option IDs

**Scenario.** Two option IDs differ only by whitespace before normalization. A uniqueness check happens too early.

**Starting fixture.** Options ids a and space-a-space; both trim to a.

Your user is a learner or content author; the affected surface is the practice runner and generation status. Keep authorized source set, generation identity, and usage budget visible in the model. The user-facing operation is to retrieve evidence and validate a generated item.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace authorized retrieval, runtime payload validation, and generation gateway. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 09.5.6 — A generation spinner has no terminal path

**Scenario.** The provider rejects a request, but the UI keeps a pending flag because cleanup only occurs after success.

**Starting fixture.** Generation starts; provider rejects; status remains pending.

Your user is a learner or content author; the affected surface is the practice runner and generation status. Keep authorized source set, generation identity, and usage budget visible in the model. The user-facing operation is to retrieve evidence and validate a generated item.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace authorized retrieval, runtime payload validation, and generation gateway. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.
