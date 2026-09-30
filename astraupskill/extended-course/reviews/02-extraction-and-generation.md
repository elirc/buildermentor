# Review 02: extraction and generation

Attempt chapters [04](../04-extraction-coordinate-systems.md), [05](../05-generation-and-citation-membership.md), and [06](../06-deduplication-and-bank-depth.md) first. These answers focus on representation boundaries and on promises that the current code does not make.

## BM-04A: representation ledger

Markdown and text read stored UTF-8 files into strings. PDF parsing reconstructs page text and adds page markers. DOCX passes through HTML conversion and Turndown. EPUB converts readable flow chapters to Markdown and joins them. URL extraction reads previously stored Markdown; the separate fetch helper creates that representation from an HTTP response. In every case, chunk offsets later address the extracted string, not automatically the original container's physical layout.

A PDF offset does not identify a pixel rectangle. A DOCX offset does not identify an original XML run. An EPUB offset does not by itself identify a chapter location in an e-reader. A URL plus offset does not identify an immutable remote-page revision. A correct answer can propose added metadata, but it must label it as proposed. The current remote page may have changed since ingestion while the stored Markdown and chunk remain internally consistent.

## BM-04B: PDF fallback

The primary page is cleared from the pages array when fallback succeeds. The fallback's three pages become the representation, including the blank middle page. The final nonblank page retains number three because the final map uses pages rather than nonEmpty. If all fallback pages are blank, the function throws no_text_layer. The relevant issue is text extraction or document suitability, not an embedding request that this parser has not yet performed.

Full credit requires both the clearing step and the numbering source. An answer that says blank pages are removed has confused the emptiness check with the returned representation. An answer that recommends automatic OCR describes a feature absent from the shown path. A useful next test would simulate partial primary output followed by failure and assert that fallback output is not contaminated by the partial primary pages.

## BM-04C: corrected extraction claims

A recognized extension selects a parser; it does not prove the file's bytes are valid for that format. The thirty-second abort signal applies to the shown fetch operation, not every later ingestion or embedding task. The one-hundred-character check rejects very short converted output; it does not prove relevance or quality. The url branch of extractToMarkdown reads a stored representation rather than always refetching. no_text_layer reports the absence of extractable text and explicitly leaves OCR outside this path.

A prioritized test should reflect actual learner inputs. For a PDF-heavy workflow, a multi-column page with known expected reading order is more informative than another trivial paragraph. For URL references, saved HTML with navigation and code blocks can expose conversion quality. State whether the test exercises local conversion, external networking, or both. Do not call a saved-fixture test evidence for real redirect destination policy.

## BM-05A: context reduction

The context mapping sends the chunk ID and content.slice(0, 2000). It does not copy the title, page number, or character start into GenContext through that map. The 2,700-code-unit chunk contributes only its first two thousand code units. If an important qualification appears near code unit 2,400, the full stored chunk can contain it while this prompt prefix does not.

To inspect the actual model request, follow the selected prompt builder and callLlm boundary with an appropriately controlled fixture or captured safe request representation. A retrieval result alone is insufficient because prompt construction transforms it. Do not assume a valid citation ID proves the model saw every character of the referenced chunk. This is a representation question before it is a model-quality question.

## BM-05B: membership result

The stored array is blue, blue, red. Green is absent from the valid set and is removed. Duplicate valid IDs are retained because the code filters rather than deduplicates the array. The membership result does not establish factual support: a generated answer can cite blue while making a statement that blue contradicts or never mentions.

A suitable semantic fixture gives blue a statement such as a retry limit of three and supplies a generated item claiming the limit is unlimited while citing blue. A pure ID filter will accept the identifier, so a separate content-support evaluation is needed to mark the item wrong. The goal is not to force semantic evaluation into the membership helper; it is to stop reporting that helper as proof of entailment.

## BM-05C: source-required proposal

Current successful empty retrieval allows context and prompt construction to continue with no grounding chunks. A retrieval exception instead interrupts the awaited path. A proposed source-required mode would explicitly detect the successful empty result before the model call, return a distinct explanation, and invite an appropriate action such as choosing a source or changing scope. That new behavior needs tests distinguishing empty evidence from dependency failure.

Before applying the rule universally, decide whether behavioral or general interview-practice modalities may intentionally use knowledge not drawn from an uploaded source. A mode-level policy may be more appropriate than a global prohibition, but that is a product decision. Full credit requires a current/proposed comparison rather than silently rewriting current behavior in the answer.

## BM-06A: serial acceptance

A is accepted and its vector joins the local list with E. B is compared against both and skipped because its similarity to A reaches the threshold. C is compared against E and A and is accepted under the fixture assumptions. The successful inserted candidates are A and C. If B arrives first and is below threshold against E, it can be accepted, causing A to be skipped under the symmetric above-threshold relation. Then B and C represent the accepted set.

The algorithm selects according to candidate order and the growing accepted-vector list; it does not evaluate all candidates and choose the highest-quality representative. A strong answer names that order dependence and avoids suggesting that cosine deduplication supplies a pedagogical quality ranking. If the fixture does not specify every necessary similarity, the correct response is to identify the missing assumption rather than invent it.

## BM-06B: requested versus inserted count

The requested count is three. One candidate is skipped for its empty stem, one for similarity, and one inserts, so generateItems returns one. Under no concurrent changes and successful insertion, the active count rises from nine to ten. The shown top-up loop does not repeat that same modality until the count reaches twelve. It accumulates the actual inserted count and proceeds through the targets.

This result is consistent with the implementation even though the target remains unmet. A retry or later replenishment invocation may request more, but the source does not promise that a single invocation fills the bank exactly. A complete explanation differentiates requested count, returned candidate count, accepted count, and final stored count. Those four quantities are useful incident metrics because each can diverge for a different reason.

## BM-06C: concurrent top-up

Both callers can observe ten and each request two. If each produces two distinct accepted items and all inserts succeed, a possible final count is fourteen. The visible count-then-generate sequence does not reserve capacity. This is a possible interleaving, not a claim that every deployment necessarily reaches it or that semantic duplicates are required.

For a soft target, exceeding twelve may be acceptable; the important evidence might be bounded resource use, eventual replenishment, and no harmful duplicate content. For a hard maximum, a capacity decision needs coordinated enforcement, such as transactional reservations or another atomic acceptance policy. The design must specify how failed generation releases reserved capacity and how retries identify the same logical request. Naming a lock without defining its scope, lifetime, and failure behavior is not a complete answer.

## Review milestone

The learner should now connect extraction, chunking, retrieval, prompt construction, citation filtering, deduplication, and insertion without treating any one stage as proof of all the others. Ask for a fresh trace involving a blank PDF page, an oversized chunk, an empty grounding result, and a skipped generated candidate. The strongest answer preserves each stage's representation and count, names the decisive branch, and keeps proposed improvements separate from current behavior.
