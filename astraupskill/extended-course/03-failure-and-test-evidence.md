# 03: Empty evidence and unavailable retrieval

## One boundary, several internal failures

Read retrieveWithDeps in [retrieve.ts](../../apps/api/src/rag/retrieve.ts), then read the failure and query-compilation cases in [ingest-retrieval.test.ts](../../apps/api/test/ingest-retrieval.test.ts). The function is intentionally testable through injected dependencies. That seam lets a test control embedding and query outcomes without contacting either service. It also gives this chapter a clean way to separate internal causes from the public result.

The function embeds an array containing the query and takes the first returned vector. It rejects that value if it is not an array, if it is empty, or if any element is not finite. Only after those checks does it join the vector into a bracketed literal, obtain the model name, and invoke the query dependency. Successful rows pass to rankRetrievedRows. A catch around the whole operation replaces failures with ApiError status 503, code retrieval_unavailable, and a fixed safe message.

An empty result is different. If embedding and querying succeed but the query returns no rows, ranking returns an empty array. If rows exist but all fail the similarity floor, ranking can also return an empty array. Neither outcome necessarily throws. The public distinction therefore separates a completed retrieval process with no qualifying result from an operation that could not reliably complete. Collapsing both into "no sources found" would tell the caller something the failure path does not establish.

The distinction is especially important in a learning application. A user might respond to no evidence by uploading a better document or changing a topic. A temporary dependency failure calls for a different response. Even if both outcomes leave the screen without a citation, the corrective action differs. Product behavior should preserve that causal information instead of using visual similarity as a reason to merge states.

## A worked failure ledger

Create six cases. In the first, embedding returns a finite nonempty vector and the query returns one qualifying row. The result is a chunk array. In the second, the same vector leads to an empty query result. The result is an empty array. In the third, embedding returns an empty vector. The query is not called, and the outward result is the typed unavailable error. In the fourth, embedding returns a vector containing NaN; the same validation branch prevents querying.

In the fifth case, embedding succeeds and the query throws a database error. The outward error has the same safe status, code, and message as the invalid-vector cases. In the sixth, the modelName dependency throws. It is evaluated inside the try block before the query call completes, so the same catch boundary applies. The source does not expose a different public error code for each of these internal failure stages.

This shared public response does not mean the internal cause is identical. Tests can prove query non-invocation for invalid vectors while separately proving the query failure is translated. Operational instrumentation could record a bounded stage category without returning private provider details. Such instrumentation is a design proposal unless found elsewhere; this helper does not visibly log a stage-specific diagnostic in the shown catch.

Notice another limit of the vector validation. It checks array shape, nonemptiness, and finiteness. It does not directly check an expected embedding dimension or model-specific vector length. A two-number vector is valid for this helper's local guard and is used in the tests. That does not prove it is accepted by the real database's configured vector column. A test that passes the injected boundary can therefore be valid while making no claim about production dimensional compatibility.

## Errors are translated across a trust boundary

The test fixture throws an error containing private-looking provider detail and asserts that the outward error has the safe public shape and does not reveal that detail. This is a focused contract test. It checks the exposed error object, not a complete logging and telemetry policy. A system might still log sensitive values elsewhere, or it might omit useful internal diagnostics; neither conclusion follows from this test alone.

The catch also covers errors thrown while ranking rows. For example, unexpected runtime row shapes could fail after query completion. The public result would still be unavailable under the broad boundary. That design simplifies the caller's failure category but can make internal diagnosis less specific unless other observability exists. A reviewer should discuss that tradeoff explicitly rather than assuming broad error translation is either universally good or universally bad.

Do not propose returning raw exceptions to make debugging easier. A better design question is which internal categories and correlation identifiers can be safely recorded, and how an operator links a public unavailable response to those records. The public message can remain stable while diagnostics improve. An educational exercise can model stage labels without adding actual logging to the application or pretending such logs currently exist.

## Three tests, three kinds of evidence

The fixture suite uses multiple seams. A pure ranking test supplies rows directly and checks their final order and boosted value. It establishes transformation behavior for those rows and options. It does not execute SQL, test ownership filtering against real data, or evaluate semantic relevance. Its strength is determinism and precise numerical expectations.

An injected query test checks that user scope reaches the dependency alongside the vector literal and model. This establishes propagation through retrieveWithDeps. It does not prove that any arbitrary query dependency actually enforces the scope. The dependency could ignore the options, and the propagation assertion would still pass. That is why the production adapter has a separate test surface.

The adapter test mocks db.execute, calls the actual retrieve entry point, takes the generated SQL object, and compiles it with PgDialect. It asserts ownership, readiness, and model predicates in the SQL and checks parameter values rather than interpolated user text. This is stronger evidence about the actual query construction than a hand-written fake query. It still does not run PostgreSQL, check database permissions, populate two real users' rows, or validate an execution plan.

The final category is ingestion fixture evidence. The test reads a local Markdown fixture, runs extraction and chunking, and compares exact slices plus selected metadata. That is a real parser-path test for the fixture, but not a provider integration or retrieval-quality benchmark. A professional report names each category accurately. Saying "all retrieval behavior is tested" erases the most important boundaries of the evidence.

## Debugging laboratory: a green test and a bad deployment

Imagine a deployment returns unavailable responses because its vector dimension differs from the embedding provider's output. The existing injected tests use a two-number vector and pass. There is no contradiction. The test's contract was local validation and propagation, not compatibility with a deployed vector column. The correct response is to add evidence at the missing integration boundary, not to dismiss the unit test as useless.

A focused integration plan would identify the configured model, expected dimension, schema declaration, and actual provider output shape. It would use an isolated environment and controlled data, avoiding production changes. The plan should explain which assertion would fail under the mismatch and which dependencies it requires. Do not label this plan a passing test before running it. The course's documentation-only work does not authorize setting up external accounts or changing runtime configuration.

Another incident involves a user receiving no chunks while a developer sees the expected source in the database. The source's existence is not enough. Revisit eligibility, embedding model, readiness, candidate cutoff, adjusted floor, and final limit. A successful empty result means the process returned no qualifying chunks under its actual inputs. It does not prove the user has no documents, and it does not prove the source was included among candidates.

## Designing independent evidence

For each claim, write the smallest test seam that can falsify it. A ranking-order claim can be tested with rows. A scope-propagation claim needs a dependency spy. A query-construction claim needs the actual adapter and compiled SQL. A database-isolation claim needs real scoped data and database execution. An answer-grounding claim needs the generation path and evidence relationship. These layers complement one another; none should be inflated to cover every later stage.

Then add a negative case that defeats a plausible wrong implementation. For vector validation, assert the query was not called, because checking only the final error could pass even if an invalid vector was sent to the database and failed there. For error redaction, include a distinctive internal detail and assert it is absent from the public error. For SQL binding, inspect parameters and ensure the chosen user value is not embedded directly in SQL text.

Finally state what was not tested. This is not a ritual disclaimer. It tells the next engineer which uncertainty remains and prevents duplicate effort at an already proven seam. A report that says "compiled SQL predicates checked; no live database executed" is more actionable than either "secure" or "untested." Precision makes the evidence useful for planning the next experiment.

## Independent exercises

### BM-03A: classify six outcomes

For a valid vector plus empty rows, an empty vector, a vector containing Infinity, a thrown query error, a thrown modelName error, and successful rows all below the floor, predict the public outcome and whether the query dependency is invoked. Include the ordering detail that distinguishes modelName failure from query failure. Explain why two unavailable cases can require different operational fixes.

### BM-03B: repair an overclaim

A report says, "The mocked SQL test proves PostgreSQL tenant isolation, the two-number vector proves production embedding compatibility, and the safe public message proves no sensitive values are logged." Rewrite the report into supported claims. For each removed overclaim, propose one additional evidence source or test type. Keep the proposal bounded and avoid running services as part of this writing exercise.

### BM-03C: design a discriminating test

Choose one wrong implementation: query before validating the vector, raw dependency message returned to callers, topic boost applied after filtering, or user ID omitted from the production SQL. Write a fixture and assertion plan that fails specifically for that mistake. Name the seam used, the expected signal, and one important behavior the test does not establish. You may use pseudocode, but do not overwrite existing tests or learner answers.

## Hints and milestone

For BM-03A, follow argument evaluation and the try boundary. For BM-03B, distinguish generated SQL from executed SQL. For BM-03C, an assertion about non-invocation can be more discriminating than an assertion about the final error. Compare your plan with [review guide 01](reviews/01-retrieval-foundations.md) after drafting it.

The milestone is an evidence matrix that connects claim, seam, fixture, expected observation, and remaining uncertainty. Keep it for the later capstone. When you can explain both why a test is valuable and why it is insufficient for a broader claim, you are ready to investigate ingestion and generation without confusing plausible output with verified grounding.
