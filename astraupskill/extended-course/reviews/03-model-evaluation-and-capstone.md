# Review 03: executable models, evaluation, and capstone defense

This review covers chapters [07](../07-executable-contract-laboratory.md), [08](../08-evaluation-without-confidence-theater.md), [09](../09-proposed-generation-receipts.md), and [10](../10-independent-grounding-capstone.md). Design exercises can have several valid solutions. Grade coherence, source accuracy, and the ability to explain failure windows rather than requiring one favored architecture.

## BM-07A: correspondence and limits

rankCandidates represents adjustment, filtering, ordering, and slicing. It omits SQL, database field conversion, and full provenance mapping. citationMembership represents allowed-ID filtering and retains valid duplicates; it omits factual support evaluation. acceptSerial represents the growing list of accepted vectors and candidate-order effects; symbolic similarity and absent persistence mean it does not test real cosine or commits. retrievalStages represents the guard and dependency-call order; it returns tagged objects rather than the application error type and does not rank returned rows.

The model's default parameter applies when minSim is undefined, while production nullish coalescing also handles null. The supplied fixtures use undefined or numbers, so this difference does not change their expected results. A claim of equivalence for arbitrary runtime inputs would need to handle it. Full credit requires noticing both agreement on the covered domain and the limit beyond it, rather than treating any simplification as proof the model is useless.

## BM-07B: mutation outcomes

Moving the floor before the boost should break the boost-boundary case. Removing accepted-vector accumulation should break the within-batch dedup case, because B is no longer rejected due to A. Treating empty rows as unavailable should break the successful-empty case. Deduplicating citation IDs should break the valid-duplicate characterization case. These changes should not automatically affect unrelated cases with independent state.

The first three contradict current behavior represented by their fixtures. Citation deduplication could be an intentional policy change, but it still differs from current filtering and needs updated acceptance criteria. A useful mutation note says why the failure is expected and whether the proposed behavior is desired. Simply forcing assertions to match changed code without a contract decision is not a meaningful test improvement.

## BM-07C: verification statement

A valid note identifies the exact Node command, the observed eleven named cases if executed, and the model's in-memory scope. It states that no application integration, live database, provider call, or semantic generation evaluation was performed. It names a next evidence layer, such as compiling the production adapter SQL or executing a controlled database fixture. If not run, it says so and reports only manual inspection outcomes.

Do not accept a note that says eleven production tests passed. The script's own output explicitly calls them educational model cases. A reviewer should also distinguish case count from assertion count. Accurate verification language is part of the engineering result, not an optional administrative detail.

## BM-08A: six evaluation cases

A strong cutoff case places the relevant topic-hit row thirteenth by raw order while showing it would win after global adjustment. A boost-boundary case uses a raw value below the floor that crosses it with the requested topic. A version-conflict case includes two sources with incompatible policies and an explicit authority rule. A truncation case places the supporting qualification outside the supplied prefix. A valid-ID false-support case cites an allowed chunk while contradicting it. A pedagogical case is correct but tests a label when the intended skill is applied judgment.

Each case needs an observable stage. Candidate membership requires more than a pure reranking test. Prompt exposure requires inspecting the constructed context. Semantic support requires reading the supplied evidence and generated claim. Difficulty requires a teaching rubric. Award full credit when the learner resists collapsing those observations into one similarity score.

## BM-08B: overlapping failures

There are four distinct items in the union of the two described failure groups: two plus three minus the one shared item. That arithmetic does not determine how many items have no citations after filtering, because an item with an invented ID may also retain an allowed one. It also does not determine pedagogical quality. The table should preserve per-item flags or judgments for each dimension rather than derive unprovided counts.

The important reasoning is about denominators and intersections. A report that says five affected items double-counts the shared case. A report that says six clean items in every dimension overreaches because other dimensions were not specified. Evaluation summaries should remain traceable to item-level observations so reviewers can inspect combined failures rather than rely on ambiguous percentages.

## BM-08C: release gate

A defensible gate compares old and proposed retrieval on the same judged fixtures, checks support against the evidence actually supplied to generation, and requires a performance measurement in a suitable integration environment before making latency or cost claims. It can reject a change that improves relevant-source inclusion but introduces unacceptable contradictory evidence, latency, or provider cost under the chosen product requirements.

Thresholds should come from those requirements and the evaluation design, not arbitrary numbers selected to make a proposal pass. A learner may propose provisional thresholds, but must label them as decisions needing approval or calibration. Locally executable model checks and pending integration measurements should be listed separately. This makes a partial evidence packet useful without misrepresenting it as a completed release validation.

## BM-09A: fingerprint policy

A coherent fingerprint includes the semantic inputs that define one request's result under the chosen contract. User scope, topic, modality, effective difficulty, requested count, and generation-contract version are reasonable candidates. Treating absent difficulty and explicit two as equivalent is valid if the fingerprint canonicalizes the effective value consistently. Treating them differently is also possible, but needs a reason and clear user-facing semantics.

Evidence freezing is a major design choice. If retrieved chunks are frozen at acceptance, the receipt can refer to a stable evidence set and revisions. If retrieval happens anew on each recovery attempt, the same request may see changed evidence unless the protocol defines how the first accepted result becomes authoritative. Full credit requires consistency rather than one mandatory choice. Reusing a request ID with a different modality or owner must not silently replay an incompatible result under a scoped design.

## BM-09B: crash recovery

Before durable acceptance, a retry can create the operation because no authoritative receipt exists. After acceptance but before provider work, it should find the accepted state and either wait, acquire eligible work, or return a pending result according to the design. After provider response but before commit, external work may need repetition unless a recoverable result was stored; the proposal must not claim the database can roll back the provider call. After commit but before client response, a retry should obtain the authoritative completed result under an idempotent acceptance contract.

For atomic final visibility, item writes and completed receipt need a coordinated commit boundary. For partial progress, the receipt must expose which items are accepted and whether the result is final. Either approach must specify failure and retry behavior. Deduct credit for a state named completed that contains only a mutable bank count rather than the promised result identity.

## BM-09C: stale workers and capacity

A stale worker needs an authoritative acceptance check, such as matching a current ownership token in a conditional completion transition. Merely observing that its old lease expired does not stop its process or invalidate its result automatically. Worker B's completion should prevent A from overwriting the authoritative outcome. The exact mechanism can vary, but the learner must identify the state compared and the atomic decision point.

Two distinct request receipts do not reserve bank slots. If a hard maximum matters, capacity coordination is a separate invariant. A design may combine receipt and reservation records, but it must still explain both identities and transitions. For a soft target, accepting extra items may be permitted; the packet should say so and address remaining resource concerns without inventing a hard limit.

## BM-10A: capstone packet rubric

Score source accuracy, current/proposed separation, fixture quality, test discriminating power, recovery reasoning, and handoff clarity independently. A citation-fidelity packet must distinguish valid IDs from supported claims and track prompt truncation. A retrieval packet must separate candidates from reranking and avoid invented benchmark results. A recovery packet must handle partial progress, stale workers, and the difference between request identity and capacity.

Require at least one counterexample that would defeat a plausible incorrect implementation. A fixture where every score is far above the floor cannot test boost/filter ordering. A citation fixture containing only valid supported claims cannot reveal membership-versus-entailment confusion. A receipt test with no crash or duplicate request cannot establish recovery semantics. The packet should explain why each fixture matters.

## BM-10B: adversarial review

A useful review identifies the exact unsupported claim and the evidence boundary it crosses. For example, a plan may say compiled SQL proves deployed isolation, a valid citation proves support, or a completed model run proves transaction safety. Correct it to the narrower supported statement and specify the missing evidence. Avoid vague criticism that the design needs more tests without naming a falsifiable scenario.

If no defect is found in the inspected sample, a valid review states the inspected source paths, fixtures, and assumptions, then lists the remaining scope. Clean sample review is not proof that every possible behavior is correct. This is especially important when another learner's packet spans extraction, providers, database transactions, and user interfaces: a bounded review can be useful without pretending to cover all of them.

## BM-10C: maintainer handoff

The handoff should lead with the concrete problem and resulting proposed behavior, then identify evidence obtained and work still required. For citation fidelity, an abandonment criterion might be that the new segmentation loses necessary context more often than it improves support on the judged corpus. For retrieval, an unacceptable cost or contradictory-source increase could block rollout. For recovery, unresolved stale-worker acceptance or ownership leakage should block implementation approval.

The strongest handoff can be read independently of the course. It uses exact source anchors and fixture identifiers, avoids claiming planned tests passed, and names the decision a maintainer must make next. A large word count or elaborate diagram does not earn credit if those essentials are missing. The final standard is a proposal that another engineer can challenge, reproduce, and improve using the evidence supplied.
