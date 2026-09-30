# 02: Exact provenance and approximate chunk budgets

## Two kinds of precision coexist

Read [chunker.ts](../../apps/api/src/rag/chunker.ts) and the provenance assertions in [ingest-retrieval.test.ts](../../apps/api/test/ingest-retrieval.test.ts). The chunker makes an exact string-slice promise while using an approximate token estimate. Those claims are compatible, but they must not be confused. Exact source offsets do not mean exact language-model token counts. Approximate token budgets do not make source offsets approximate.

The Chunk interface includes content, headingPath, pageNumber, charStart, charEnd, and tokenCount. The final content is obtained with md.slice(start, end). The test compares that same source slice with the emitted content. This is a strong local invariant: the chunk is not reconstructed by joining normalized paragraphs or reformatting Markdown after its offsets are calculated. If formatting changes, the offsets and content would need to be derived consistently from the same source representation.

In JavaScript, string length and slice indices refer to UTF-16 code units. They are not UTF-8 byte offsets and not necessarily counts of visible characters. For a string containing an emoji represented by a surrogate pair, one visible symbol can occupy two code units. A citation consumer that interprets charStart as a byte position in an encoded file can therefore highlight the wrong text even when the chunker is internally correct. A cross-language integration must agree on the coordinate system.

The existing Markdown fixture verifies the extraction path returns the expected text and that emitted chunks match exact slices. It also checks one heading path and page attribution. It does not establish equivalent parsing fidelity for every document format or every possible Unicode sequence. A useful extension would test representative non-ASCII inputs and downstream highlighting conventions, but such an extension is a proposal until implemented and executed.

## Parse blocks before packing chunks

parseBlocks scans lines and tracks an absolute position. Blank lines advance the position but do not become blocks. Recognized page markers become page blocks. Headings beginning with one through six hash signs followed by whitespace become heading blocks. Triple-backtick fences are consumed as code blocks, pipe-leading lines are grouped as table blocks, and remaining text becomes paragraphs until a boundary is encountered.

This is a deliberately specific parser, not a full CommonMark implementation. Its fence checks look for triple backticks at the start of a line. A reader should not assume every alternate Markdown fence or indentation convention receives identical treatment. The lesson is to identify the accepted syntax from the parser and test fixtures, then decide which additional syntax matters for the product. General Markdown knowledge is useful background, but it does not override the actual regular expressions.

The position bookkeeping uses each line's length plus one as it advances through text split on newline. Block ends are clamped where needed to the source length. The emitted content remains a contiguous slice, which means gaps between included blocks can remain inside the slice. Blank lines are not stored as independent blocks, but they can still appear in a chunk spanning the surrounding blocks. "Blank lines are skipped" is therefore not equivalent to "blank lines are removed from chunk text."

That distinction matters for exact citation. If a proposed refactor reconstructs chunks by joining only block text, it may erase the original spacing while retaining old offsets. A test that merely searches for a phrase could still pass. The slice equality assertion would catch the mismatch. Prefer assertions that encode the relationship between fields over assertions that only confirm some expected words appear.

## Headings define sections selectively

chunkMarkdown maintains a heading stack. Headings at levels one through three flush the current section, pop headings at the same or deeper level, push the new heading, and update the section heading path. Those headings are used as metadata rather than appended as ordinary content blocks in that branch. Headings at levels four through six are parsed as headings but do not take the same section-boundary branch; they can remain among the section's content blocks.

Work through a document with a level-one title, a level-two topic, then a level-three subtopic. The metadata path grows from title to title-plus-topic to title-plus-topic-plus-subtopic. A later level-two heading removes the previous level-two and deeper entries before adding its own text. The result reflects the current hierarchical path rather than a list of all headings ever encountered. A level-four heading does not add a fourth metadata level through this code path.

This design creates an important testing pair. Verify that a new level-two section does not inherit the previous level-three subtopic, and verify that a level-four heading remains in the content slice as expected. A test checking only that headingPath is nonempty cannot detect either error. The richer test describes both the metadata boundary and the source-content boundary.

For a worked example, imagine title Workers, second-level heading Retries, third-level heading Backoff, and then second-level heading Monitoring. Text under Monitoring should carry Workers and Monitoring, not Workers, Retries, Backoff, Monitoring. If a learner implements a stack that only pushes, the failure is conceptual rather than an off-by-one typo. The appropriate debugging question is which headings must cease to be ancestors when the new heading arrives.

## Packing uses target, maximum, and overlap differently

The constants name a target of 400 estimated tokens, a maximum threshold of 550, and overlap of 60. The estimate is the ceiling of string length divided by four. These are not calls to a model tokenizer. A paragraph with many short symbols or a different writing system can have a model token count unlike this heuristic. The property being computed is deterministic for the JavaScript string, but its relationship to provider token usage is approximate.

The packer starts from the next new block. If that block alone exceeds the maximum estimate, it becomes its own chunk and is not split. Consequently, MAX_TOKENS is not a universal hard ceiling on every emitted chunk. This is a crucial current-behavior fact. A 2,400-code-unit paragraph has an estimate of 600 and can be emitted intact. A design requiring a strict provider limit would need a separate splitting or rejection policy and tests for code, tables, and prose.

Otherwise the packer greedily adds following blocks while the slice from its chosen start through the next block's end stays within the target estimate. A first block can itself be above the target but below or equal to the oversized threshold; it still needs to be emitted rather than dropped. The target guides combining blocks. It is not a rule that all individual blocks have already been normalized to exactly that size.

Overlap is calculated only within a section. The packer backs up from the previous end by roughly sixty estimated tokens, bounded by the section start, then tries to move to a word or newline boundary. The overlap may collapse if the calculated start reaches the next new block's start. The word "roughly" matters: snapping and document structure mean the repeated amount need not be exactly 240 code units or exactly sixty real tokens.

## Page attribution follows new content

Page markers are recorded by source position, and pageAt returns the most recent marker at or before a given position. The packer distinguishes mainStart, the first new content block's start, from start, which may include overlap from the previous chunk. The emitted pageNumber uses pageAt(mainStart). This means the page attributed to a chunk can describe where its new material starts even when its overlapping prefix reaches into material associated with an earlier page.

Do not use the top-level comment alone to resolve this nuance. Follow the actual argument passed to pageAt. The code explicitly marks mainStart as the page-attribution coordinate. A debugging report that says "the page number is wrong because charStart falls before the page marker" might be describing the intended overlap policy rather than a defect. The correct next question is whether the product wants first-new-content attribution, first-visible-character attribution, or a page range.

Page markers are skipped as section blocks, but a contiguous slice spanning content on both sides of a marker can still include the marker text. Skipping a marker in the block sequence is not equivalent to deleting its characters from every chunk. This is another consequence of preserving contiguous source slices. A consumer that displays raw chunk text may need a presentation decision about markers; changing the stored content would affect the exact-slice invariant unless the source coordinate model changes too.

## Debugging laboratory: a citation highlight drifts

A browser highlights the wrong phrase after a source includes an emoji near its beginning. The ingestion test still passes slice equality. Begin by checking whether the browser and server use the same source string and index convention. If the browser converts an offset to bytes or applies normalization before highlighting, the chunker may be correct while the consumer is wrong. If the source text changed after chunking, both sides might use code units yet disagree on the underlying version.

Construct a tiny fixture containing ASCII text, one emoji, a newline, and a target phrase. Record the JavaScript length, the target's slice indices, and the expected content. Then describe what a byte-based consumer would do differently. Do not use a huge production document for the first reproduction. A small fixture isolates coordinate-system disagreement from chunk packing and provider behavior.

The eventual design might require a source revision hash with citations so consumers know which exact text version the offsets address. That is a proposed extension, not a field present in the Chunk interface shown here. The course will revisit versioned provenance in a later capstone. For now, the milestone is to diagnose which invariant failed: same source, same coordinate system, or same range.

## Independent exercises

### BM-02A: predict hierarchy

Describe the headingPath for prose under these successive headings: level one Handbook, level two Ingestion, level three Parsing, level two Retrieval, and level four Tie breaks. Explain which heading texts become metadata and which remain ordinary section content under the current branching rules. State a focused assertion that catches a stale Parsing ancestor after the Retrieval heading.

### BM-02B: challenge the budget claim

A reviewer says every chunk is at most 550 true model tokens and every neighboring pair shares exactly sixty tokens. Give two independent reasons this is unsupported. Use a fictional single paragraph of 2,400 code units for one counterexample. Propose a strict-budget design question without implementing it, and explain what quality tradeoff splitting an oversized code block might introduce.

### BM-02C: explain page and offset evidence

Imagine a chunk whose overlapping start occurs before a page-two marker while its first new block begins after that marker. Predict which coordinate determines pageNumber. Explain why slice equality can remain true even if the attributed page differs from the page at charStart. Then list the minimum evidence needed to investigate a downstream highlight that uses the wrong range after a source edit.

## Hints and milestone

For BM-02A, inspect the heading-level condition as well as parseBlocks. For BM-02B, distinguish an estimated threshold from a hard guarantee. For BM-02C, compare start and mainStart. Use [review guide 01](reviews/01-retrieval-foundations.md) only after writing a prediction.

You are ready to continue when you can defend exact slice provenance without exaggerating tokenizer accuracy, explain how metadata and content differ, and identify the source representation a citation addresses. Those habits will later help distinguish a correct retrieval result from a faithfully grounded generated answer.
