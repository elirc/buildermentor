# 08: Evaluate retrieval and learning quality separately

## Choose a claim before choosing a metric

The ranking code in [retrieve.ts](../../apps/api/src/rag/retrieve.ts) returns an adjusted similarity, while [generate.ts](../../apps/api/src/items/generate.ts) turns retrieved evidence into learning items. Neither number of returned chunks nor a high adjusted score is a complete measure of educational quality. This chapter develops an evaluation plan tied to the actual pipeline and its failure modes, using controlled local fixtures rather than invented performance results.

Begin with a question that can be answered. Does the candidate query include the relevant source for a known task? Does reranking place it early enough to survive the final limit? Does the prompt contain the supporting sentence after truncation? Does the generated item make a claim supported by that sentence? Does the item test the intended skill at the chosen difficulty? These are related questions, but they need different labels and observations.

An evaluation that assigns one overall score can hide a failure at a critical stage. A beautifully written question with an incorrect answer is not rescued by fluent wording. A correct question with an invalid citation may still teach the concept but fail a source-grounding promise. A source-supported question can be too trivial for the intended senior judgment exercise. Define separate dimensions before combining results into a release decision.

## Build a small, inspectable corpus

Use a fictional corpus whose authoritative statements are short enough for a human to inspect. Include a retry policy with a specific limit, an incident note distinguishing empty results from outages, a versioning note with a qualification, and a code example with a known output. Give each source a stable local identifier and preserve the exact text used for evaluation. The goal is not to imitate the whole production corpus; it is to create cases where support and contradiction can be determined unambiguously.

Add purposeful distractors. A near-duplicate source might describe an older retry limit. A highly similar paragraph might discuss the same mechanism for a different subsystem. A topic-tagged source might be less relevant than an untagged one. A long chunk might place the crucial qualification beyond the two-thousand-code-unit prompt prefix. Each distractor tests a specific pipeline decision already visible in the source.

Do not create hundreds of automatically varied sentences and call the resulting count coverage. Distinct cases should differ in a meaningful property: eligibility, ranking boundary, source version, contradiction, prompt exposure, or modality. A ten-case corpus with clear counterexamples can be more useful than a thousand superficially different paraphrases. The evaluation report should explain why each case exists and which wrong behavior it can reveal.

## Track stage-specific outcomes

For retrieval, record whether the judged relevant source was eligible, entered the candidate set, survived the adjusted floor, and appeared in the final returned set. If you cannot observe one stage in a chosen test seam, mark it unknown rather than inferring it from the final result. The existing mocked SQL test can establish construction but not real candidate membership. A pure ranking fixture can establish floor and order but assumes its candidate input.

For generation, record the exact evidence prefix supplied to the prompt, the returned citation IDs before and after membership filtering, and a human judgment of support for each important claim. Keep invalid-ID rate separate from unsupported-claim rate. A model can have zero invalid IDs while repeatedly misreading allowed chunks. Conversely, an otherwise correct item can include an invented ID that the filter removes, leaving no stored citation.

For pedagogy, use modality-specific criteria grounded in the prompt's intent. MCQ distractors should represent plausible misconceptions, not obviously absurd choices. Recall key points should be atomic enough to grade consistently. System-design rubrics should reward requirements and tradeoffs rather than a single memorized architecture. Code-review seeded issues should be discoverable from the presented code, while defensible clean aspects should not be penalized. These criteria require reading the item, not merely validating JSON shape.

## A worked scoring example

Suppose a recall item asks why an unavailable vector provider should not be reported as no evidence. The supplied chunk explicitly distinguishes failure to complete retrieval from successful empty results. The generated answer correctly explains that distinction, but its sourceChunkIds contains one allowed ID and one invented ID. After membership filtering, the allowed ID remains. On separate dimensions, the item can receive credit for conceptual correctness and source support while still recording an invalid raw citation attempt.

Now change the generated answer to say an unavailable provider proves the user has no documents. Keep the same allowed citation ID. Membership still succeeds, but the support and correctness dimensions fail. This pair is valuable because it prevents a reviewer from using a valid-ID check as a proxy for grounding. The same identifier can accompany either a supported or contradicted claim.

A third variant asks only "What is the error code?" and expects retrieval_unavailable. It may be factually correct and supported, but it measures recall of a label rather than the intended operational distinction. If the target difficulty is applied judgment, the item may fail the pedagogical criterion. Separate dimensions let the team discuss the real problem instead of arguing over one blended score.

## Compare changes with paired cases

Suppose you propose increasing the candidate count or changing the topic boost. Evaluate the old and proposed behavior on the same labeled cases. Record where the relevant source moves, which distractors enter, how latency or cost would need measurement, and whether generated support improves. A paired comparison reduces noise from changing both the corpus and algorithm at once.

Do not claim a performance improvement from a pure in-memory ranking experiment. It can count comparisons or show output differences, but real query latency depends on the database, corpus, indexes, and deployment conditions. Likewise, a single provider response is not enough to establish stable generation quality. If the provider is nondeterministic, an evaluation plan should specify repeated runs or another method for measuring variability, while keeping the cost and privacy implications explicit.

For this documentation exercise, you can complete the design without contacting a provider. Write expected source relationships and proposed acceptance thresholds, then mark execution as pending. An honest unexecuted plan is valuable because it defines what future evidence must look like. Fabricated numeric results would make the course less useful than a clearly bounded plan.

## Resolve reviewer disagreement

Two reviewers may disagree about whether a generated explanation is supported. Require them to identify the exact claim and the exact supplied evidence span. One reviewer may be reading the complete stored chunk while the other correctly considers only the prompt prefix. Another may treat an older source as authoritative despite a newer contradictory source. A structured disagreement log often reveals a representation or version mismatch rather than a purely subjective quality difference.

Use a small calibration set before grading a larger batch. Discuss a supported claim, a contradicted claim, an unsupported but plausible claim, and a claim that depends on a missing qualification. Write the decision rule in plain language. For example, "support must be present in the evidence actually supplied to the generator, not merely somewhere in the source repository" is a concrete rule connected to the truncation behavior.

Keep uncertainty visible. If a question genuinely requires domain knowledge beyond the provided material, label it for expert review rather than forcing a false binary judgment. The application is designed to teach engineering skills, so some tasks may intentionally involve synthesis. The product must decide when synthesis is acceptable and how citations should communicate its boundaries. Evaluation should reflect that policy, not silently impose an incompatible one.

## Independent exercises

### BM-08A: design six cases

Create six fictional evaluation cases covering candidate cutoff, topic boost near the floor, source version conflict, prompt truncation, valid-ID false support, and pedagogically weak but factually correct output. For each, specify the source fact, the wrong behavior it can reveal, and the stage where evidence must be observed. Keep the corpus small enough for another learner to inspect manually.

### BM-08B: separate metrics

An evaluation batch has ten items. Two return invented raw citation IDs that are removed. Three make unsupported claims while citing allowed IDs. One belongs to both groups. Explain why adding the two counts does not give the number of distinct affected items. Then propose a table that preserves raw citation validity, post-filter citation availability, claim support, and learning quality separately. Do not infer unprovided counts for the other dimensions.

### BM-08C: write a release gate

Draft a release gate for a proposed candidate-count change. Include paired fixtures, a semantic support review, a performance measurement plan, and a condition for rejecting the change despite improved retrieval recall. Label which parts can be completed locally and which require an authorized integration environment. Avoid arbitrary success percentages unsupported by a product requirement.

## Hints and milestone

For BM-08A, make each case defeat a plausible wrong implementation or interpretation. For BM-08B, track intersections rather than double-counting. For BM-08C, improved candidate inclusion can still worsen cost or distractor behavior. Review guidance is in [review guide 03](reviews/03-model-evaluation-and-capstone.md). The milestone is a testable evaluation proposal with no invented results and no single metric pretending to measure every stage.
