# 06: Deduplication and bank depth are moving boundaries

## Generation count is a request, not the inserted result

Continue reading [generate.ts](../../apps/api/src/items/generate.ts), this time focusing on stemOf, existingVecs, the insertion loop, bankTargets, and topUpBank. The function's comment says it generates, deduplicates, inserts, and returns the inserted count. That final count is more useful than assuming the requested count equals the number of new items. Generated candidates can be skipped, and the model response's array length is itself a separate input to the loop.

The schema declarations wrap arrays of payloads with optional sourceChunkIds defaulting to an empty array. In this file, the array schema does not express an exact length equal to opts.count. The prompt asks for a count, but the loop processes the returned data.items. A model returning fewer structurally valid items can yield fewer candidates. A model returning more can present more candidates to the loop, subject to other validation performed by callLlm and payload schemas. Do not infer exact cardinality from a natural-language instruction alone.

The loop derives a stem according to modality and skips a candidate if that stem is empty. It embeds the stem, compares a returned vector against existing vectors using cosine and a threshold of 0.92, and skips candidates at or above that similarity threshold. If a vector exists and the candidate is not skipped, it pushes that vector into the local existingVecs before inserting. This means later candidates in the same call can be compared against earlier accepted candidates, not only against the initial database bank.

## Work a serial candidate trace

Assume the database initially supplies one active-item vector E. The model returns candidates A, B, and C with nonempty stems. For this educational trace, assume embedding returns a vector for each candidate and a controlled cosine function gives similarity A-to-E of 0.80, B-to-E of 0.70, B-to-A of 0.95, and C-to-all-current-vectors below 0.92. A is accepted, its vector is pushed, and its insert is awaited. B is then skipped because it is too similar to A, even though it is not too similar to the original E. C is accepted. The inserted count is two if both inserts succeed.

The trace shows why testing only comparisons against the initial bank is incomplete. Within-batch suppression is visible in the mutable local vector list. It also shows why candidate order matters: the first accepted representative can cause a later similar candidate to be skipped. A policy that chooses the best of a duplicate cluster would require a different algorithm, because the shown loop does not score all candidates and then pick a global representative.

Now imagine A's insert throws after its vector has been pushed. The function exits through the thrown error unless a caller catches it; the local vector list is not a durable record of A's acceptance. The push does not prove the database insert committed. More broadly, this file does not wrap the entire loop in an explicit transaction. Whether the database abstraction or caller establishes a broader transaction must be inspected separately before claiming all-or-nothing generation.

The practical incident question is therefore about partial progress. If earlier inserts succeeded and a later operation fails, a retry may encounter a changed bank. It can generate different candidates, suppress some duplicates, or insert additional items. Deduplication by semantic similarity is not the same as an idempotency key tied to one logical generation request. A later capstone can propose durable request receipts, but this chapter first characterizes the visible sequential behavior.

## Missing vectors change the path

The code checks whether vec exists before comparing or pushing. If no first vector is returned, it can proceed to insert with stemEmbedding null. That is distinct from retrieval's validation of a query vector. Do not import the earlier helper's nonempty finite-vector guard into this function. Both use embedding services, but they have different local checks.

This does not establish every possible behavior of embedTexts or database schema constraints. The function may receive stronger guarantees from a provider wrapper, and the database may reject certain values. The source fact is that the local branch uses truthiness of vec and stores null when absent. A complete robustness review should follow those dependencies before declaring whether a malformed or missing embedding is reachable in normal operation.

A useful test plan controls the embedding dependency to return no vector and verifies the intended behavior at this boundary. If product policy requires all active items to have deduplication vectors, the current local behavior would need a deliberate change or a stronger upstream contract. If graceful insertion without a vector is intentional, monitoring and later backfill may matter. Either policy can be discussed coherently once current behavior is stated accurately.

## Bank targets select modalities

bankTargets looks up a topic and returns an empty list if none exists. It classifies certain topic IDs as code-heavy by prefix: db., test., and sec.owasp. Code-heavy topics receive code-reading MCQ and code-reading recall targets; other topics receive ordinary MCQ and recall targets. The numerical targets are twelve and eight. If productionModality is present, a third target of three is added using that configured modality.

These are explicit source rules, not an inference from a topic's English title. A topic named Databases with an unrelated ID does not enter the code-heavy branch because of the word in its name. Conversely, a matching ID prefix drives the branch regardless of how a learner would categorize the topic semantically. A proposal to use metadata instead of identifier prefixes would be a design change requiring migration and compatibility decisions.

The BANK_DEPTH constant also lists twelve, eight, and three, but bankTargets constructs its own target values in the shown implementation. Do not assume modifying the exported constant necessarily changes every target calculation. Trace references before recommending a configuration change. This is a small example of why a symbol with the right name is not enough evidence of the active control path.

## Top-up computes a snapshot need

topUpBank iterates the target modalities. For each, it counts active items for the topic and modality. If the count is already at or above target, it continues. Otherwise it computes need as target minus have and calls generateItems with that count and difficulty two. It accumulates actual inserted counts and returns the total. The comment mentions a difficulty spread, but the shown call passes difficulty two. Describe the argument, not a broader spread inferred from the comment.

A target of twelve with ten active items produces a request for two. If generation inserts only one because another candidate is skipped, topUpBank does not visibly loop again for the same modality until the exact target is reached. It moves through the for loop. The name topUpBank expresses intent, but the code does not guarantee that one invocation finishes with every bank at target depth under all outcomes.

Concurrent callers introduce another question. Two callers can both observe ten active items and both request two before either has inserted. The visible count-then-generate sequence does not itself reserve the missing slots. Semantic deduplication may reduce duplicates, but it is not a numeric capacity reservation and does not prove the final count cannot exceed twelve. A concurrency-safe capacity policy would require a separate mechanism and an explicit product decision about whether the target is a minimum, soft goal, or hard maximum.

The lesson is not that every over-target bank is a severe defect. A target used for replenishment may intentionally be a soft threshold. The review should ask what behavior is required and then test that behavior. Confusing a soft target with a hard invariant creates unnecessary locking designs; confusing a hard invariant with a soft target creates race conditions. The source gives the current sequence, while the product contract determines which guarantee must be added.

## Independent exercises

### BM-06A: serial deduplication

An initial bank contains vector E. Candidates A, B, and C arrive in that order with nonempty stems and valid vectors. A is below threshold against E. B is below threshold against E but at 0.93 against A. C is below threshold against every accepted vector. Predict inserts and the local vector list before each comparison. Then reverse A and B under an explicitly symmetric similarity assumption and explain what changes. Do not claim a globally best representative is selected.

### BM-06B: top-up arithmetic

A modality target is twelve and the active count is nine. The model returns three valid candidates, one has an empty stem, one is a semantic duplicate, and one inserts successfully. Predict the requested count, returned inserted count, and final active count under the stated no-concurrency assumptions. Explain why the function name does not guarantee twelve at the end of this invocation.

### BM-06C: concurrency design brief

Two callers both count ten active items before generating for a target of twelve. Describe a possible over-target outcome without assuming duplicate stems. Then write two alternative product contracts: a soft replenishment target and a hard maximum. For each, identify the minimum additional evidence or mechanism needed. Keep proposed locking, reservations, or receipts clearly separate from current code.

## Hints and milestone

For BM-06A, the local vector list grows after an accepted comparison. For BM-06B, count successful inserts, not requested or returned model candidates. For BM-06C, distinguish duplicate-content control from bank-size control. Answers are in [review guide 02](reviews/02-extraction-and-generation.md). The milestone is a trace that can explain partial progress without falsely promising either exactly-once generation or an exact final bank size.
