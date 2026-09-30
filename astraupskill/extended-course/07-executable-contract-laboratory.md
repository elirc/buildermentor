# 07: Build a contract argument from a small executable model

## Why this model exists

The first six chapters required manual prediction. The [retrieval contract model](labs/retrieval-contract-model.mjs) turns selected predictions into dependency-free executable examples. It imports only Node's assertion library, uses in-memory fictional data, and writes results to standard output. It does not import application modules, initialize a database, load environment configuration, call a model provider, or modify files. Run it from the project root with the command below when Node is available.

```powershell
node astraupskill/extended-course/labs/retrieval-contract-model.mjs
```

This is an educational model, not a replacement for [the application fixture tests](../../apps/api/test/ingest-retrieval.test.ts). It isolates a few relationships from [retrieve.ts](../../apps/api/src/rag/retrieve.ts) and [generate.ts](../../apps/api/src/items/generate.ts) so that a learner can reason about counterexamples without bootstrapping external services. The distinction is part of the lesson: a model can expose a conceptual mistake while remaining insufficient evidence that the deployed system is correct.

The model deliberately simplifies shapes. Ranking rows use id, raw, and topicHit rather than the full database and public retrieval interfaces. The stage model returns tagged plain objects instead of throwing ApiError. Serial acceptance uses symbolic vectors and an injected similarity lookup rather than real embedding arrays and cosine arithmetic. It does not simulate database inserts or transactions. Those simplifications make the exercises compact, but they constrain the claims you may make from a passing run.

## Predict before executing

Read the case names and write an expected outcome for each before running the script. This turns execution into feedback rather than a source of answers. A pass message tells you the supplied assertion agrees with the model, but your written prediction reveals whether you understood the underlying rule. Keep that prediction file in your own learner workspace, not inside application code.

The ranking cases distinguish boost-before-floor, absence of a requested topic, preservation of a zero floor, and the twelve-candidate boundary. The citation case demonstrates that membership filtering retains duplicate allowed IDs. The serial-dedup cases show within-batch influence and the local missing-vector branch. The failure cases distinguish successful empty rows from unavailable retrieval and check query non-invocation where appropriate.

Do not combine all of those into one enormous assertion. A failure should identify a particular contract. If the zero-floor case fails, investigate defaulting behavior rather than scanning a monolithic expected output. Small named cases make the model useful as a teaching instrument because they associate a symptom with a decision boundary. The same principle applies to application tests, though their fixtures and setup may be more complex.

## Match the model to source explicitly

Create a correspondence table with one row per modeled function. rankCandidates represents the adjustment, floor, sort, and slice sequence, but it receives already prepared numeric rows and does not perform SQL or Number conversion from a database field. citationMembership mirrors allowed-ID filtering but does not evaluate whether a claim is supported. acceptSerial represents local order-dependent suppression without persistence. retrievalStages represents the vector guard and dependency-call ordering without the production error type or ranking after query completion.

The table should include both matched and omitted behavior. This is how you avoid a common modeling failure: quietly adding validation that production lacks, then celebrating the model's stricter behavior as a production guarantee. For example, the model's minSim parameter uses a default parameter, while production uses nullish coalescing on opts.minSim. The supplied exercises use undefined or numeric values, so the covered cases agree. A runtime null value would need explicit attention before claiming equivalence across every JavaScript input.

Similarly, symbolic vector labels are sufficient to demonstrate candidate-order dependence, but they do not validate cosine implementation, dimension compatibility, zero norms, or floating-point behavior of actual embeddings. The model's injected similarity function is an oracle for the fixture. A review should ask whether the oracle encodes the intended relationship, not mistake it for an independently verified embedding metric.

## Mutation exercise without touching the application

Copy the model to a fresh learner directory outside the project if you want to experiment. Do not overwrite the provided model or application functions. In that copy, move the topic filter before the boost, remove the valid-ID predicate, or stop adding accepted vectors to the local list. Predict which named cases fail. Then execute only the copied model and compare results with your prediction.

The goal is discriminating evidence. A mutation that removes within-batch vector accumulation should fail the serial-dedup case because B is no longer compared against accepted A. It should not necessarily affect citation membership or empty-row classification. If every mutation causes every test to fail, the tests may be coupled through shared state or poor setup. If a meaningful mutation causes no failure, identify whether the behavior is untested or the mutation is outside the stated model scope.

This approach is more informative than measuring line coverage alone. Executing a line does not prove an assertion can detect a wrong decision on that line. A counterexample fixture creates a reason the correct and incorrect implementations diverge. The earlier raw-0.52 topic hit is valuable precisely because early filtering and post-boost filtering produce different outputs. A row far above the floor would not distinguish them.

## Read the assertion count honestly

The script reports eleven named model cases. A case can contain more than one assertion; the final number is a case count, not a claim about all possible branches or production test coverage. Some cases check both a returned tag and a call count. Others compare a list of accepted identifiers. A report should preserve this terminology rather than inflating a small model into a comprehensive regression suite.

When the script passes, you can say that these supplied cases passed in the current Node execution. You cannot say the production SQL was executed, the parser handled every document format, the real provider emitted compatible vectors, or the generated items were semantically correct. Those are not omissions to hide. They define the next evidence layer for a serious engineering task.

If Node is unavailable, do not install dependencies merely to complete the reading exercise. Record the command as not run and complete the manual traces. The source is short enough for an independent review of the expected outcomes. Execution is useful feedback, but truthful reporting is more important than converting every planned command into a claimed pass.

## Debugging laboratory: an unexpected green result

A learner changes the proposed public policy to require unique citation IDs, then runs the unchanged model and sees green. The result is expected: the model characterizes current membership behavior, including duplicates. It does not test the new uniqueness policy. To evaluate the proposal, create a separate function and assertions in the learner copy, explicitly naming the changed contract. Do not rewrite the current-behavior assertion to make history disappear.

This distinction between characterization and acceptance tests is useful beyond this course. A characterization test records what the current code does. An acceptance test records what a chosen requirement demands. They can conflict during a planned behavior change. The review must decide which behavior is intended and update implementation and documentation accordingly. A green characterization suite alone cannot approve a new requirement.

Another learner claims the symbolic-dedup model proves the database bank cannot exceed its target. Ask where the model represents bank count, concurrent callers, or insertion. It does not. The missing state is enough to reject the claim without rerunning anything. A model's vocabulary tells you what it can possibly establish. If the property names database durability but the model has no durable state, an additional argument is required.

## Independent exercises

### BM-07A: source correspondence

Write the four-row correspondence table for rankCandidates, citationMembership, acceptSerial, and retrievalStages. For each, name one source behavior represented and one behavior omitted or simplified. Include the null-defaulting difference and explain why it does not invalidate the supplied numeric and undefined fixtures while limiting a broader equivalence claim.

### BM-07B: mutation prediction

Choose two mutations in a learner copy: move the floor before the boost, remove accepted-vector accumulation, treat an empty successful row list as unavailable, or deduplicate citation IDs. Predict affected cases and unaffected cases. Explain whether each mutation is an accidental defect under current behavior or a possible intentional policy change that would need different acceptance tests.

### BM-07C: evidence statement

Write a five-sentence verification note after either executing or manually inspecting the model. State the exact command or reason it was not run, the observed case result, the modeled source relationships, the excluded integrations, and the next evidence needed for one chosen production claim. Avoid the words fully tested unless you define a genuinely complete finite scope.

## Hints and milestone

Inspect the imports and state before describing safety or coverage. Treat a model oracle as an assumption to document. The [third review guide](reviews/03-model-evaluation-and-capstone.md) contains review criteria. The milestone is not merely a green run: it is the ability to explain exactly what the run supports and to identify a mutation that the supplied cases would detect.
