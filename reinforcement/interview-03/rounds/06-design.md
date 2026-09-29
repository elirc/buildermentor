# ShipShape / buildermentor: Junior system-design and data-model interview

Work one case at a time in approximately 40 minutes. These are six distinct scenarios viewed through this interview round. Select a case you have not recently rehearsed. The [source map](../README.md), [scorecard](../SCORECARD.md), and [project defense](../PROJECT-DEFENSE.md) support your attempt. Afterward use the [separate interviewer notes](../_interviewer/rounds/06-design.md).

## How to run this round

Design the smallest vertical slice that supports this case. Begin with one user journey and two explicit non-goals. Identify the authoritative record, the command that changes it, and the read representation the user sees. Use the current repository architecture as a starting constraint rather than introducing a new service for every noun.

Draw a component diagram with trust and persistence boundaries. Define an API example, a minimal data model, and the consistency rule that matters for the fixture. Walk a successful request, a rejected request, and a failure after part of the work has begun. Separate logical operation identity from delivery or request identity.

The interviewer will increase request volume or introduce another process. Explain which existing assumption fails first. Estimate a bottleneck with declared hypothetical inputs; do not invent measured production traffic or latency. Add caching, batching, indexing, or a queue only when it addresses that stated bottleneck without weakening the invariant.

Deliver a diagram, three example outcomes, one failure-recovery path, and an observability plan. Explain what data you would inspect to distinguish availability from correct domain progress. State the integration evidence still needed before calling the design implemented.

## 09.6.1 — JSON parses but the answer is missing

**Scenario.** A generated question has valid JSON syntax but references a correct option ID that does not exist in its options.

**Starting fixture.** Options a,b; correctOptionId=c; otherwise valid fields.

Your user is a learner or content author; the affected surface is the practice runner and generation status. Keep authorized source set, generation identity, and usage budget visible in the model. The user-facing operation is to retrieve evidence and validate a generated item.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace authorized retrieval, runtime payload validation, and generation gateway. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 09.6.2 — Grounding references an unauthorized chunk

**Scenario.** An item cites a source identifier outside the caller’s authorized retrieval set. The text may look plausible.

**Starting fixture.** Allowed chunks s1,s2; generated references include s9.

Your user is a learner or content author; the affected surface is the practice runner and generation status. Keep authorized source set, generation identity, and usage budget visible in the model. The user-facing operation is to retrieve evidence and validate a generated item.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace authorized retrieval, runtime payload validation, and generation gateway. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 09.6.3 — A score rewards duplicate retrievals

**Scenario.** An evaluation counts the same relevant chunk several times because it appears repeatedly in the retrieved list.

**Starting fixture.** Retrieved [s1,s1,s2]; relevant set [s1,s3]; k=3.

Your user is a learner or content author; the affected surface is the practice runner and generation status. Keep authorized source set, generation identity, and usage budget visible in the model. The user-facing operation is to retrieve evidence and validate a generated item.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace authorized retrieval, runtime payload validation, and generation gateway. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 09.6.4 — Two requests spend the same remaining budget

**Scenario.** Two generation requests independently read the same available allowance and both reserve it.

**Starting fixture.** Cap100; spent60; requestA estimate30; requestB estimate30 concurrently.

Your user is a learner or content author; the affected surface is the practice runner and generation status. Keep authorized source set, generation identity, and usage budget visible in the model. The user-facing operation is to retrieve evidence and validate a generated item.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace authorized retrieval, runtime payload validation, and generation gateway. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 09.6.5 — A model returns duplicate option IDs

**Scenario.** Two option IDs differ only by whitespace before normalization. A uniqueness check happens too early.

**Starting fixture.** Options ids a and space-a-space; both trim to a.

Your user is a learner or content author; the affected surface is the practice runner and generation status. Keep authorized source set, generation identity, and usage budget visible in the model. The user-facing operation is to retrieve evidence and validate a generated item.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace authorized retrieval, runtime payload validation, and generation gateway. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.


---

## 09.6.6 — A generation spinner has no terminal path

**Scenario.** The provider rejects a request, but the UI keeps a pending flag because cleanup only occurs after success.

**Starting fixture.** Generation starts; provider rejects; status remains pending.

Your user is a learner or content author; the affected surface is the practice runner and generation status. Keep authorized source set, generation identity, and usage budget visible in the model. The user-facing operation is to retrieve evidence and validate a generated item.

### Project-specific follow-through

Start at the [project source map](../README.md), then trace authorized retrieval, runtime payload validation, and generation gateway. Locate one current symbol that supports your explanation and one assumption the fixture adds. If the application already handles the scenario, characterize that behavior instead of inventing a fix. Record the repository state you inspected so later changes do not silently invalidate your answer.

Before opening the interviewer notes, write a result for the supplied fixture and one counterexample of your own. Ask the interviewer to vary exactly one fact, then explain what changes and what stays invariant. Finish with one sentence naming the evidence that would be needed to move from this practice answer to an application claim.

**Evidence to keep:** your first prediction, the artifact requested in this round, the strongest follow-up question, your revised explanation, and any check that remains unrun. Repeating the same answer faster is not the goal; surviving a changed input is.
