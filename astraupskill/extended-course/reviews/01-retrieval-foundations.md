# Review 01: retrieval foundations

Use this guide after attempting chapters [01](../01-candidates-and-ranking.md), [02](../02-provenance-and-chunk-boundaries.md), and [03](../03-failure-and-test-evidence.md). Grade the intermediate reasoning, not only the final identifiers. These exercises develop a method for auditing retrieval changes rather than memorizing a fixture.

## BM-01A: ranking calculation

With topic trees, maple receives the boost and has an adjusted score approximately 0.58. Alder and birch remain at 0.57. Moss becomes approximately 0.53 and fails the 0.55 floor. The surviving order is maple, alder, birch for these simple identifiers, and limit two returns maple and alder. Without topicId, maple remains at 0.53 and fails; moss also fails. Alder and birch survive and are returned in that order.

A full answer records both raw and adjusted values, the filtering decision, the tie-break, and the final slice. If a future change returns birch before alder, the ledger points to ordering. If maple disappears only when a topic is supplied, the ledger points to boost or filtering behavior. Final names alone do not identify which transition changed. Use approximate numerical comparison for floating-point arithmetic rather than claiming every decimal sum has an exact binary representation.

## BM-01B: candidate truncation

One valid construction gives the first twelve rows raw scores decreasing from 0.720 to 0.709 and no topic hits. Give the thirteenth row raw score 0.708 and a topic hit. The thirteenth is excluded by the twelve-candidate boundary. If all thirteen were globally adjusted, its score would be approximately 0.758 and it would outrank every plain row. Production reranking cannot select a row it never receives.

A good evaluation question asks whether increasing candidates improves judged relevance enough to justify additional query, transfer, and reranking cost for representative user queries. Another asks whether a wider set changes source diversity or introduces more weak evidence near the floor. Neither assumes that more candidates automatically improve latency or answer quality. Full credit requires an unambiguous raw order and a clear distinction between hypothetical global ranking and current candidate reranking.

## BM-01C: helper boundaries

Zero minSim uses the default is contradicted by nullish fallback: zero is retained. Topic_hit alone guarantees a boost is contradicted because the condition also requires a truthy topicId. Ownership filtering is present in the production SQL is supported by the user predicate. The helper validates a positive integer limit is contradicted by the absence of such validation in the shown helper; whether public callers validate it requires more source.

localeCompare is bytewise ordering is not supported and is generally the wrong description of that operation. Every returned score is raw cosine similarity is contradicted by the topic adjustment. A strong answer avoids turning helper limitations into a blanket statement that the public API is unsafe. The next investigation should identify caller validation, identifier formats, and schema constraints before asserting an externally reachable defect.

## BM-02A: heading hierarchy

Prose under Handbook has the title in its path. Under Ingestion it has Handbook and Ingestion. Under Parsing it has Handbook, Ingestion, and Parsing. When Retrieval arrives at level two, the stack removes the old level-three and level-two entries and becomes Handbook, Retrieval. A subsequent level-four Tie breaks heading does not add a metadata ancestor through the level-at-most-three branch. It remains section content rather than defining a new metadata section in that branch.

A focused assertion checks exact equality of the Retrieval prose's headingPath with the two expected entries, not merely containment of Retrieval. Exact equality detects the stale Parsing ancestor. A separate content assertion can verify that the level-four heading text is present in the appropriate slice. Keep metadata and content checks distinct so one cannot accidentally mask the other.

## BM-02B: budget limits

The token estimate is the ceiling of UTF-16 string length divided by four, not an actual model tokenizer. In addition, a first oversized block is emitted intact rather than split. A 2,400-code-unit paragraph estimates to 600 and can become a chunk above the nominal 550 threshold. The claim of a universal 550 true-token ceiling is therefore unsupported for two independent reasons.

Overlap is approximate because the start is adjusted to boundaries and may collapse. It is not exactly sixty actual tokens. A strict-budget proposal must decide how to split oversized blocks, which tokenizer and model version define the budget, and how offsets and source fidelity remain correct. Splitting code could separate a declaration from its usage or leave an incomplete syntactic fragment. A stronger budget guarantee has a quality tradeoff that deserves an explicit design rather than an undocumented constant change.

## BM-02C: page and offset evidence

The page number is computed at mainStart, the first new block, so the described chunk is attributed to page two. Its content can begin earlier because start includes overlap. Slice equality remains true because content is still taken from the exact start-to-end range. The page field expresses the chosen attribution policy, not a guarantee that every character in the chunk belongs to one page.

To investigate a shifted highlight after an edit, collect the exact source version used for chunking, the version displayed to the user, charStart and charEnd, the stored content, and the consumer's indexing and normalization rules. A source revision identifier or hash would help connect those versions, but the shown Chunk interface does not itself supply that field. Do not claim the course has added versioned citations merely by recommending this evidence.

## BM-03A: outcome classification

A valid vector with empty rows returns an empty array and invokes the query. An empty vector and a vector containing Infinity are rejected before querying and become the safe unavailable error. A thrown query error occurs after query invocation and becomes the same public error. A thrown modelName error occurs while preparing the query call arguments; the query function is not invoked, and the catch translates the error. Successful rows all below the floor return an empty array after the query ran.

Different unavailable cases need different fixes because a provider output problem, model-name dependency failure, and database execution error are not interchangeable causes. The public error intentionally compresses those causes into a stable safe category. A complete answer preserves both the shared public result and the distinct internal stage. It does not infer that the current helper logs those stages.

## BM-03B: corrected evidence report

The adapter test exercises the actual SQL construction through a mocked database executor and compiles the query to inspect predicates and bound parameters. It supports a query-construction claim. It does not execute PostgreSQL against two users' data. An isolated database integration test with known ownership fixtures would address that missing behavior, while still requiring a carefully stated scope about roles and deployment configuration.

The two-number vector supports local shape validation and dependency propagation in the fixture. Production compatibility needs evidence about model output dimensions and the database vector schema, ideally through a bounded integration case. The public error assertion supports safe outward translation for the injected failure. A logging claim requires inspecting and, where appropriate, testing actual logging paths and sinks. These are three different evidence gaps, not one generic request for more tests.

## BM-03C: discriminating tests

For query-before-validation, return an empty or nonfinite vector, install a query spy, assert the safe error, and also assert zero query calls. The latter assertion distinguishes validation from a database rejection that happens later. For leaked error details, throw a distinctive private-looking message from a dependency and assert the public error's fixed shape plus absence of that detail. This does not establish how internal logs handle the message.

For boost-after-filter, supply a topic-hit row at raw 0.52 with requested topic and floor 0.55. Assert it survives at approximately 0.57. The incorrect early filter would remove it. For omitted ownership SQL, call the actual adapter with a controlled owner value, compile the generated SQL, and assert the predicate and bound parameter. That detects query construction changes but remains short of live database isolation evidence.

Any one of these is a valid exercise answer when the seam and limitation are explicit. Avoid assertions that mirror the entire implementation without expressing a contract. The aim is a small counterexample to a plausible mistake, not a second copy of every line in the function.

## Independent review rubric

Score each answer on four dimensions: inputs stated completely, transitions followed in order, result explained with evidence, and scope limited honestly. A learner who calculates ranking correctly but calls the score a probability has a contract misunderstanding to repair. A learner who identifies a useful unit test but dismisses it because it is not end-to-end has an evidence-composition misunderstanding to repair.

For the final oral check, change one variable in a fixture: remove topicId, set minSim to zero, insert a higher-level heading, move a page marker, or make modelName throw. Ask the learner to predict the earliest affected boundary and the evidence needed to verify it. The ability to transfer a method to a new input is the milestone. Keep the completed matrix and provenance trace for later ingestion and generation chapters.
