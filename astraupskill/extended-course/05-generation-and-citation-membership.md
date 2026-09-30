# 05: Generation and citation membership are separate contracts

## Follow evidence into a generated item

Read [items/generate.ts](../../apps/api/src/items/generate.ts) and [the generation prompts](../../apps/api/src/llm/prompts/generate.ts). Retrieval supplies evidence, but generating a learning item introduces new transformations and new failure modes. This chapter traces the handoff without assuming that a valid citation identifier proves every sentence is supported.

generateItems first looks up the topic and returns zero if it is absent or not a subtopic. It reads the user's settings and selects the first configured code language, falling back to TypeScript. It retrieves grounding using the topic name and description, passes the requesting user and topic, requests up to six chunks, and sets minSim to 0.3. This floor differs from retrieval's default 0.55. A description of generation that says it always uses the default floor would therefore be wrong even though the retrieval helper's default is correctly documented.

The function also selects ten recent item payloads for the topic and modality, orders them by creation time, and extracts truncated stems for the prompt's avoid-duplication context. This prompt context is not the same as the later embedding-based deduplication check. One influences generation by instruction; the other conditionally skips generated candidates before insertion. Both can be useful, but they produce different evidence and do not guarantee identical behavior.

## The prompt receives a reduced evidence shape

The GenContext chunks contain only an ID and content, with each content value sliced to two thousand code units. The rich retrieval fields such as source title, page number, heading path, and character start are not copied into this context object. The generated prompt can refer to chunk IDs, but it does not receive all provenance fields through this mapping. A later display layer may obtain them elsewhere; that requires another trace.

The content truncation creates a precise boundary. A retrieved chunk can be longer than the text shown to the generator. If a cited chunk contains a relevant sentence after the first two thousand code units, that sentence was not supplied through this context mapping. A reviewer should not infer that the model saw the complete retrieved chunk merely because the chunk identifier is valid. Evidence availability to a generator is a function of the actual prompt construction.

This observation becomes particularly important with the chunker's oversized-block policy. Chapter 02 showed that a large block may remain intact. Here, the prompt takes only a prefix of each retrieved content string. The two choices interact: preserving an oversized source block for provenance does not mean generation receives the entire block. An evaluation should include a fixture with critical evidence near the truncation boundary if the product relies on such documents.

## Different modalities use different prompts

The modality switch chooses an LLM purpose, prompt builder, prompt version, and schema. Multiple-choice and recall modes have code-reading variants. System-design, behavioral, and code-review modes have their own prompt builders. The source also uses different stem fields: stem for MCQ and recall variants, scenario for system design, question for behavioral, and code for code review. A deduplication analysis that assumes every item has a field named stem will miss these branches.

The prompt text asks for particular educational qualities: plausible distractors and rationales for MCQs, atomic key points for recall, rubric criteria and grader reference notes for design, explicit signals for behavioral questions, and seeded issues plus clean aspects for code review. These are instructions to the model. Schema validation can enforce parts of the returned shape, but the wording itself is not proof that every generated distractor is plausible or every seeded issue is correct.

Keep three layers separate in your review: requested qualities in the prompt, structural validation in schemas, and semantic quality evaluation of the resulting item. A well-formed JSON response can still contain a wrong explanation. A correct explanation can still have poor pedagogical difficulty. A useful evaluation rubric names these independently rather than assigning one vague quality score to everything.

## Citation filtering checks membership

After the model returns data, generateItems builds a set of valid chunk IDs from the retrieved grounding. For each item, it separates sourceChunkIds from the payload and later filters those IDs through the set before inserting. An identifier not present in this request's grounding set is discarded. This is a concrete protection against storing arbitrary citation IDs from the model in this field.

It is not a semantic entailment check. A model can name an allowed chunk while writing a claim that the chunk does not support. The membership filter cannot detect that mismatch because it checks identifiers, not the relationship between text claims and evidence. A complete grounding evaluation needs examples where the ID is valid but the assertion is wrong, as well as examples where an invalid ID is supplied.

The filter also does not deduplicate valid IDs. If the model returns the same allowed identifier twice, both pass the predicate. That may or may not matter to later consumers, but it is the visible behavior. A proposed set-based normalization would change the stored array's multiplicity and perhaps order. Describe it as a change, not as an existing guarantee inferred from the use of a Set for membership.

For a worked example, grounding contains chunks alpha and beta. The model returns sourceChunkIds alpha, outsider, alpha. The stored array through this filter is alpha, alpha. The outsider disappears, but the repeated allowed ID remains. If the generated text makes an unsupported assertion about beta, filtering alpha does not prove or disprove that assertion. The evidence and claim relationship still requires evaluation.

## Empty grounding does not create an early return here

If retrieval succeeds with no chunks, the function still constructs context and proceeds to the modality-specific prompt. The prompt helpers include grounding material conditionally. With no chunks, that material is absent. The shown generation function does not return zero solely because the grounding array is empty. This is an important distinction from retrieval failure: a thrown unavailable error interrupts the awaited path, while an empty successful result can permit generation to continue.

A product might prefer a strict source-required mode that refuses generation without evidence. That would be a proposed behavior change needing user-facing outcomes, tests, and a decision about modalities that can reasonably use general knowledge. Do not document strict refusal as current behavior. Conversely, do not call every item generated without chunks a defect without first establishing the intended product contract.

The useful exercise is to write two traces: empty successful retrieval and failed retrieval. Identify the earliest divergence and what prompt material is present. This builds on chapter 03's distinction and shows why it matters beyond one helper. A caller may choose to continue on empty evidence while being unable to continue on unavailable evidence. The code, not a generic slogan about grounding, decides that control flow.

## Independent exercises

### BM-05A: context transformation

A retrieved chunk has 2,700 code units of content, a title, a page number, and a character start. Describe exactly which of these values enter GenContext through the grounding map and how much content enters. Give one scenario in which the full stored chunk supports a fact but the supplied prompt prefix does not contain that fact. State what evidence would be needed to inspect the actual LLM request rather than guessing from the retrieval result.

### BM-05B: citation membership

Grounding IDs are red and blue. Generated sourceChunkIds are blue, green, blue, red. Predict the stored list through the current filter. Explain two separate claims that the result does not establish: citation uniqueness and factual support. Propose a test fixture with a valid identifier but a false claim, and explain why a pure membership test cannot grade it.

### BM-05C: current behavior versus proposal

Write a comparison between current empty-grounding behavior and a proposed source-required generation mode. Include the retrieval result, whether prompt construction continues, the model-call decision, and the user-facing explanation. Identify one modality-specific product question before applying the proposed rule universally. Do not alter the application; this is a design artifact with explicit assumptions.

## Hints and milestone

For BM-05A, inspect the map into ctx rather than only RetrievedChunk. For BM-05B, filtering is not uniqueness enforcement. For BM-05C, a successful empty array and a thrown error take different control-flow paths. Answers are in [review guide 02](reviews/02-extraction-and-generation.md). The milestone is a generation trace that preserves the difference between evidence selection, prompt exposure, valid references, and actual support.
