# 01: Candidate selection is not reranking

## Start with the observable contract

The starter pack introduces a retrieval boundary. This chapter turns that introduction into a disciplined method for predicting results and reviewing changes. Read [retrieve.ts](../../apps/api/src/rag/retrieve.ts) and [ingest-retrieval.test.ts](../../apps/api/test/ingest-retrieval.test.ts). The important functions are retrieve, retrieveWithDeps, and rankRetrievedRows. They cooperate, but they do not all perform the same kind of selection.

The production adapter asks the database for candidates. The injected boundary obtains a query embedding, validates its basic shape, formats a vector literal, calls the query dependency with the model and options, and ranks the returned rows. The ranking function maps database names to the public chunk shape, adjusts similarity for a topic hit, filters by a floor, sorts, and slices. A good trace preserves those stages. Calling the entire process "semantic search" is convenient conversation, but it hides exactly the ordering decisions that exercises and regressions need to expose.

Begin with the output type. A RetrievedChunk carries a chunk identifier, source identifier, source title, content, heading path, page number, character start, and similarity. This is more informative than a bare string. If a proposed optimization returns only the content, it discards information used to connect evidence to a source. Even when the returned words remain identical, the contract has changed. Review output shape as part of behavior rather than treating metadata as decoration.

The similarity field also needs careful naming in an explanation. The returned value includes the topic adjustment when the relevant condition is true. It is not necessarily the raw database cosine similarity. It is not a calibrated probability that an answer is correct. A user interface that labels it "confidence" would need a separate product and evaluation justification. This chapter uses adjusted score for the returned ranking value and raw similarity for the database value.

## Read the SQL as a candidate boundary

The SQL selects chunks joined to sources. It filters source ownership by the supplied user ID, requires ready status, requires the current embedding model, and excludes null chunk embeddings. It orders by vector distance and chunk identifier, then limits the result to twelve rows. The topic relationship is projected as a boolean through an exists expression; it is not a predicate that discards every non-topic row.

This placement matters. Asking for a topic influences later ranking but does not make the SQL candidate set exclusively topical. A non-topic row with strong raw similarity can still be returned. A topic row outside the first twelve candidates cannot receive a later boost because it is absent from the rows being ranked. Increasing the final result limit alone cannot bring such a row back. The final slice operates on an already bounded candidate set.

For a concrete mental model, imagine thirteen eligible rows sorted by raw distance. The first twelve all have raw similarity 0.60, while the thirteenth has 0.59 and is a topic hit. If the requested topic would add 0.05, the thirteenth row could have an adjusted score of 0.64. It still does not appear in the production reranking input under these assumptions. A global ranking by adjusted score and a twelve-candidate reranking system can therefore return different winners without either arithmetic calculation being wrong.

The example deliberately fixes eligibility and raw ordering. In a real database, vector index behavior and query planning can affect how the candidate query is executed, and those questions need database evidence. The source contains the distance ordering and limit; this workbook does not infer a particular plan from a comment mentioning HNSW. To claim a plan, inspect the schema and explain output in a suitable isolated environment. A comment is not a runtime query plan.

## Follow the numerical transformation

rankRetrievedRows takes minSim from opts.minSim with nullish fallback to 0.55. It converts row.similarity with Number, then adds 0.05 when a truthy topicId is present and topic_hit is true. The floor is applied to this adjusted value. Surviving rows are sorted by descending adjusted value, then chunkId.localeCompare, and the requested limit is applied with slice.

Consider four rows: cedar at 0.52 with a topic hit, birch at 0.56 without a hit, ash at 0.56 without a hit, and dune at 0.49 with a hit. Request topic reliability, floor 0.55, and limit two. Cedar becomes approximately 0.57 and survives. Birch and ash stay at 0.56 and survive. Dune becomes approximately 0.54 and fails. Cedar is first; among the equal plain rows, the identifier tie-break puts ash before birch for these simple identifiers. The final output is cedar followed by ash.

Now remove topicId while leaving the row booleans unchanged. Neither topic-hit row receives a boost. Cedar falls below the default floor, dune remains below it, and ash precedes birch. This illustrates why the topic_hit boolean alone is not the complete condition. A row fixture with topic_hit true does not prove boosting unless the options also request a truthy topic. Tests should make both inputs explicit.

One more change reveals a useful JavaScript boundary. A minSim value of zero is preserved by nullish coalescing. It is not replaced with 0.55. An empty string topicId, by contrast, is falsy in the boost condition. These are different decisions made by different operators. Do not summarize them both as "missing option handling." Distinguishing absence, empty text, and numeric zero is often the difference between a meaningful regression test and a test that only covers happy-path defaults.

## Sort stability is not the whole tie policy

The function provides an explicit secondary comparison with localeCompare. You do not need to rely on input order for unequal identifiers with equal scores. For simple lowercase ASCII fixture identifiers such as ash and birch, the intended order is easy to calculate. For arbitrary identifiers, a claim of cross-locale byte ordering would be stronger than this code supports. The function does not use a bytewise comparator in the shown expression.

A reviewer should ask what identifier domain the application actually uses before turning this observation into a proposed change. If chunk IDs are generated in a restricted canonical format, locale-sensitive edge cases may be irrelevant to real data. If tests deliberately introduce mixed punctuation or non-ASCII identifiers, their expected order should match the contract being tested. Do not silently replace localeCompare in an educational model and then claim the model proves exact production tie behavior.

The final slice also deserves a boundary note. The TypeScript interface says limit is a number; this helper does not itself validate that it is a positive integer within a prescribed range. JavaScript slice has defined behavior for zero and negative values. Whether callers prevent those values is a separate source question. A chapter or test may characterize helper behavior without declaring the public API accepts arbitrary limits. Keep the helper contract and route validation contract in separate columns until their connection is inspected.

## Worked review: a tempting optimization

A developer proposes filtering raw similarities below 0.55 in SQL before returning candidates, arguing that the JavaScript filter already uses that threshold. The proposal changes behavior for topic hits between raw 0.50 and 0.55 that can pass after the boost, subject to floating-point boundaries. Cedar from the earlier example is a straightforward counterexample: raw 0.52 fails the proposed early filter but adjusted 0.57 passes current ranking.

The right review response is more precise than "never filter in SQL." You could design a SQL expression that applies an equivalent adjustment before filtering, but it would also need to preserve candidate selection semantics, parameter handling, tie behavior, and result limits. Alternatively, the product might intentionally choose a raw-similarity floor independent of topic preference. That would be a behavior change requiring an explicit decision and evaluation, not an optimization justified by mathematical equivalence.

Create a comparison table with old candidate set, new candidate set, old adjusted ranking, and new ranking. Use a small fixture containing at least one boosted row near the floor and one row outside the twelve-candidate boundary. This table reveals two independent questions: when filtering happens and where candidate truncation happens. A review that tests only one can miss the other. The point is not to resist optimization; it is to make changed semantics reviewable.

## Debugging an apparently missing source

A learner reports that a highly topical paragraph never appears. Start by asking which stage could have removed it. The source might not belong to the requested user, might not be ready, might have a different embedding model, or might lack an embedding. An eligible row might rank outside the initial twelve by raw distance. A candidate might fail the adjusted floor. A surviving candidate might fall beyond the final result limit. These are different explanations with different evidence needs.

A useful diagnostic artifact is a stage ledger with one row per relevant chunk. Record eligibility, raw candidate position if known, topic-hit status, adjusted score, floor outcome, and final position. Mark unknown values as unknown rather than filling them with guesses. A unit fixture can establish the latter stages without establishing production eligibility or raw position. Conversely, a SQL query trace can show candidate membership without proving that an answer generator uses the returned citations faithfully.

Avoid logging raw document content by default merely to diagnose ranking. The identifier, source relationship, model, status, and numerical transitions may be sufficient for a controlled investigation. If content is needed, choose an appropriate local fixture or authorized debugging context. This is a practical evidence-minimization choice, not a claim that the current application already implements a complete diagnostics policy.

## Independent exercises

### BM-01A: calculate the result

Use rows maple at 0.53 with a topic hit, alder at 0.57 without a hit, birch at 0.57 without a hit, and moss at 0.48 with a topic hit. Request topic trees, minSim 0.55, and limit two. Give adjusted values, survivors, sort order, and final identifiers. Repeat with no topicId. Explain why an answer containing only the two final names is insufficient for diagnosing a future regression.

### BM-01B: prove a non-equivalence

Construct thirteen eligible fictional rows where the thirteenth row by raw ordering would win if every eligible row were globally ranked with the topic boost. Keep the raw ordering unambiguous rather than relying on ties. Show the production candidate boundary and the hypothetical global result. Then propose one evaluation question that must be answered before changing the candidate count. Do not claim a larger count automatically improves every aspect of retrieval.

### BM-01C: review helper boundaries

Classify these statements as supported, contradicted, or requiring more source: zero minSim uses the default; topic_hit alone guarantees a boost; ownership filtering is present in the production SQL; the helper validates a positive integer limit; localeCompare is bytewise ordering; every returned score is raw cosine similarity. For each classification, cite an expression or identify the caller or deployment evidence still needed.

## Hints and milestone

For BM-01A, apply the boost before the floor. For BM-01B, make the thirteenth raw score just lower than the twelfth while leaving enough boost to overtake it. For BM-01C, separate code directly visible here from public API behavior delegated to callers. Answers and review criteria are in [review guide 01](reviews/01-retrieval-foundations.md).

The milestone is a reproducible ranking explanation: another learner should be able to calculate the same survivors and final order from your ledger. When you can distinguish missing candidates from low-ranked candidates, proceed to provenance. A result's rank says why it was chosen; provenance says what text it actually represents.
