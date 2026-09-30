# 10: Defend one end-to-end grounding change

## The assignment

Design a source-grounded improvement to BuilderMentor using the code paths studied in this course. You are not asked to modify the application as part of the workbook. Your deliverable is a reviewable engineering packet: current-behavior trace, proposed contract, fixtures, expected outcomes, test plan, rollout considerations, and an explicit evidence limit. Choose one of three tracks: citation fidelity, retrieval evaluation, or generation recovery.

The citation-fidelity track addresses the gap between a valid chunk ID and a supported generated claim. The retrieval-evaluation track addresses candidate selection, topic adjustment, and prompt exposure using a small judged corpus. The generation-recovery track addresses partial insertion and retries without confusing semantic deduplication with request identity. Each track uses current source anchors and requires independent reasoning beyond the worked examples.

Start with [retrieve.ts](../../apps/api/src/rag/retrieve.ts), [chunker.ts](../../apps/api/src/rag/chunker.ts), [parse.ts](../../apps/api/src/ingest/parse.ts), [generate.ts](../../apps/api/src/items/generate.ts), and [the prompt builders](../../apps/api/src/llm/prompts/generate.ts). You do not need every source file for every track. Select the relevant boundaries and explain why they are relevant. A long file list without a causal trace is not a substitute for understanding.

## Establish current behavior before proposing change

Write a one-page current-state narrative with concrete fictional inputs. Include the user's scope, source representation, relevant topic and modality, candidate/ranking decisions, and final observable result. Use numbers where the code supplies them: twelve candidates, topic adjustment 0.05, generation limit six, generation floor 0.3, two-thousand-code-unit prompt prefixes, and deduplication threshold 0.92 where applicable. Do not copy every number mechanically into a track that does not use it.

Each statement should be classified as directly observed in source, assumed for the fixture, or proposed. For example, "the generated citation list is filtered against retrieved chunk IDs" is directly observed. "the relevant qualification appears after the prompt prefix" is a fixture assumption you can make concrete. "the application rejects any unsupported claim" is a proposed policy unless you find and verify a current implementation elsewhere. This labeling prevents an aspirational design from masquerading as documentation of the checkout.

Add a counterexample to your own narrative. If you claim a page number identifies every character's page, revisit overlap. If you claim a bank reaches its target after one top-up, include a skipped candidate. If you claim a high adjusted score implies correct support, create a contradictory source with a valid ID. A capstone should demonstrate that you can challenge your own explanation before a reviewer does.

## Track A: citation fidelity

Create a source with a rule and a qualification separated by enough text that the qualification lies beyond the prompt prefix. Specify a generated claim that omits the qualification while citing an allowed chunk. Trace why membership filtering accepts the ID and why a human support review rejects the claim. Then propose a bounded improvement: different evidence segmentation, explicit supplied-span metadata, a source-required mode, or another mechanism justified by the fixture.

Your proposal must preserve a clear coordinate system. If you trim or transform chunk text, explain whether offsets refer to the original extracted string, the transformed prompt text, or both. If you introduce a source revision identifier, explain when it is computed and how consumers use it. Do not call a source URL an immutable version. The acceptance tests should include a changed source and a citation that still points to an older representation.

The review packet should also separate membership, uniqueness, and entailment. Removing duplicate IDs may improve display but does not fix unsupported claims. Rejecting unknown IDs does not prove the remaining ones support the answer. A high-quality proposal names which of these properties it improves and leaves the others as explicit limits or additional work.

## Track B: retrieval evaluation

Build a small fictional corpus containing a raw-order cutoff case, a topic-boost boundary case, and a source-version conflict. Define relevance judgments before comparing algorithms. Choose one proposed change, such as increasing candidates or altering the topic adjustment, and predict the effect on each case. Avoid changing multiple independent controls at once unless the experiment is explicitly designed to separate their contributions.

Your packet needs a stage ledger and an evaluation table. The ledger follows eligibility, candidate membership, adjusted floor, final limit, and prompt exposure. The table records source support and pedagogical quality separately from retrieval position. If a proposed change retrieves more relevant material but supplies more contradictory distractors to the generator, the result is mixed rather than automatically successful.

Include a performance plan with no invented measurements. Identify where database execution, transfer, prompt size, and provider latency would be measured in an authorized environment. State which local model checks can be performed now and which claims remain untested. The acceptance decision should be conditional on those missing results rather than presenting a design document as a completed benchmark.

## Track C: generation recovery

Use the partial-progress scenario from chapter 09, but choose your own product contract. Decide whether items become visible atomically or progressively. Define request identity, fingerprint, worker ownership, result identity, and any capacity reservation. Draw the state transitions in a small table and attach a crash point to each transition where the client could become uncertain.

Your test plan must include a late worker after lease expiry and two distinct requests competing for bank capacity. These cases force you to distinguish replay safety from concurrency control. If the target is soft, explain why exceeding it is acceptable and which resource bounds still matter. If it is hard, identify the atomic authority that enforces it. Do not rely on semantic similarity to reserve numeric slots.

The packet should explain how current generated-item fields such as generationCallId and sourceChunkIds relate to the proposed receipt. A call identifier can help trace provider activity, but you must inspect its actual semantics before treating it as a durable idempotency key. The design may reuse existing fields or add new ones, but it must say which guarantee each field supports and how recovery reads it.

## Evidence milestones

The first milestone is a source trace that another learner can reproduce without running services. The second is a fixture that falsifies at least one plausible wrong implementation or overclaim. The third is a proposed acceptance test with a clear oracle. The fourth is a review of failure and compatibility effects. The final milestone is an oral defense in which a reviewer changes one assumption and you update the outcome.

For example, a reviewer may remove topicId, insert a blank PDF page, return no embedding vector, or make a client retry after an ambiguous response. Your design should identify which invariant changes and which remains intact. If every changed assumption requires starting the explanation from scratch, the packet may be a memorized story rather than a model of the system.

Keep a decision log with rejected alternatives and reasons. A strict source-required mode may be unsuitable for one modality. A larger candidate set may increase cost without improving judged relevance. A transaction held across provider work may create unacceptable contention. Record these as tradeoffs grounded in the pipeline, not as generic warnings attached to every software project.

## Independent exercises

### BM-10A: submit the packet

Choose one track and produce the complete engineering packet. Include at least three source links, one worked trace with explicit numbers or identifiers, three independent fixtures, a separate answer key, and a current/proposed comparison. Label every unexecuted test plan. Do not modify the application to make the exercise appear completed.

### BM-10B: conduct an adversarial review

Review another learner's packet or your own after a delay. Identify one unsupported guarantee, one missing failure boundary, and one fixture that cannot detect the mistake it claims to test. Replace each with a concrete correction. If you find no defect, document the exact cases you inspected and the limitations of your review rather than simply writing approved.

### BM-10C: maintainer handoff

Write a concise handoff for a maintainer who has not read this course. State the problem, current behavior, proposed behavior, evidence already obtained, required future checks, and unresolved decision. Include a rollback or abandonment criterion for the proposal. The handoff should make it possible to decide the next action without reading your entire notebook.

## Completion standard

You complete the capstone when your packet survives a concrete counterexample and accurately distinguishes evidence from expectation. A polished diagram or lengthy document cannot compensate for an incorrect source claim. Conversely, a compact proposal with a decisive fixture and honest limitations can be ready for implementation planning even before an integration environment is available.

Use [review guide 03](reviews/03-model-evaluation-and-capstone.md) for grading criteria after submitting your work. The final skill is transferable: follow representations and decisions across boundaries, preserve the meaning of identifiers and counts, and test the particular guarantee you intend to claim. That is the foundation for changing a retrieval-assisted learning application responsibly.
