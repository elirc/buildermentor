# 04: Extraction creates the coordinate system

## The original file and the indexed text are different artifacts

Chapter 02 established that a chunk is an exact slice of a Markdown string. This chapter asks where that string comes from. Read [parse.ts](../../apps/api/src/ingest/parse.ts), especially kindFromFilename, extractToMarkdown, parsePdf, parseDocx, parseEpub, and fetchUrlToMarkdown. The central lesson is that exact provenance is relative to a representation. A character offset into extracted Markdown is not automatically an offset into a PDF, DOCX archive, HTML response, or EPUB chapter file.

For Markdown and plain text, extractToMarkdown reads the stored file as UTF-8 text. For URL sources it also reads the stored file, with a comment explaining that fetched Markdown is stored as the original. That means the URL extraction branch shown here does not fetch the remote page again. The earlier fetch and conversion step has already produced a local representation. A source update strategy must decide whether to refetch, preserve revisions, or replace that representation; none of those choices is implied merely by selecting the url kind.

This distinction protects debugging from a common category error. Suppose a website changes after ingestion and a user opens the current remote URL. The retrieved chunk may still be an exact slice of the stored Markdown while differing from the current page. That does not prove the chunker invented text. It may show that the user and the retrieval system are looking at different versions. A provenance design should make this version relationship visible rather than claiming that a URL alone identifies immutable evidence.

## File extensions select a parser

kindFromFilename lowercases the name and takes the last dot-separated segment. It recognizes pdf, epub, docx, md, markdown, and txt. Unsupported extensions produce an ApiError with status 400 and code unsupported_type. This is a parser-selection rule, not a content-sniffing guarantee. A file named notes.pdf does not become a valid PDF simply because its extension chooses that parser.

Use three examples to test your understanding. NOTES.MARKDOWN selects md after lowercasing. report.final.pdf selects pdf because the last segment matters. A filename without a recognized final segment produces the unsupported-type error. The code does not list url as a filename extension accepted by kindFromFilename even though url is part of the SourceKind union. URL ingestion has a distinct route into the extraction system.

An upload boundary may impose additional checks such as size, storage location, or allowed content types, but those checks are not established by this function. To review upload safety, trace the caller and storage layer as well. The narrow claim here is enough for a useful exercise: you can predict parser selection and error shape without treating the filename as a proof of content validity.

## PDF text has a reconstruction policy

parsePdf reads the file buffer and first uses pdf-parse with a custom page renderer. For each text item it examines the vertical position from the transform array. A change greater than one unit from the prior item's vertical position inserts a newline; otherwise text items are separated with a space when appropriate. It collects each page's reconstructed text. That is a heuristic for a reading order and line structure, not a complete preservation of visual layout.

The distinction matters for multi-column pages, tables, headers, and positioned annotations. A visually adjacent pair of words may arrive in an extraction order that requires special handling. The shown algorithm is easy to reason about for simple fixtures, but a successful parse does not prove semantic reading order for every PDF. A meaningful quality evaluation should include document layouts representative of the user's material rather than only a one-column paragraph.

If the primary parser throws, the fallback imports unpdf, obtains a document proxy, and extracts text without merging pages. It clears the pages array before pushing fallback results. This clearing step prevents partially collected primary pages from being silently combined with fallback pages after an exception. A test that simulates partial primary progress followed by failure would be a useful discriminating case. Without clearing, duplicated or mixed extraction could create misleading page numbering.

If both paths fail, the function throws a parse_failed error whose message includes the primary error message. Contrast that with retrieval's fixed safe public error from chapter 03. Error policies differ across boundaries in this source; do not assume the retrieval policy applies everywhere. This observation is not an instruction to expose or collect private errors. It is a source-reading fact that a later review can use to decide whether a consistent public error policy is desired.

## Empty pages and page numbers

After parsing, the function checks whether any page has non-whitespace text. If none does, it throws no_text_layer with a message explaining that OCR is out of scope. It does not run OCR in this path. A scanned document can therefore be unsupported for meaningful ingestion even if the PDF container itself is readable. The correct user action differs from retrying a temporarily unavailable embedding provider.

The nonEmpty array is used for the emptiness check. The returned Markdown is built from the original pages array, not from nonEmpty. Each page receives a numbered marker based on its position and its trimmed text. This preserves numbering across blank pages in the returned representation. If page one is blank and page two has text, dropping the blank page before numbering would change the meaning of the page label. The shown implementation avoids that particular renumbering by mapping pages.

Consider three pages: text A, blank, text C. The resulting representation has markers for pages one, two, and three, with the blank page contributing an empty text segment after its marker. Later chunk attribution depends on marker positions and the first new block. This gives you a concrete bridge from extraction policy to chapter 02's page logic. The page field is not inferred from the number of emitted chunks; it originates in the extraction representation.

## DOCX and EPUB conversion

parseDocx converts the document to HTML using mammoth, then passes the HTML through Turndown. The configured Turndown service uses ATX headings and fenced code blocks. The generated Markdown is a transformed representation, so offsets point into that output. A user-facing citation that needs to highlight a run inside the original DOCX would require a mapping beyond the simple Markdown offsets shown here.

parseEpub opens the EPUB, iterates its flow, skips entries without an ID, obtains each chapter's HTML, converts nonempty chapters to Markdown, and joins them with blank lines. If no readable chapter parts remain, it throws parse_failed. Again, this is a linear extracted representation. Chapter-file boundaries and original EPUB locations are not emitted as dedicated fields in this function's string result.

These conversion paths create a useful design exercise. If a product requires precise navigation back to original document locations, what metadata must survive conversion? A PDF page marker may be enough for page-level navigation but not pixel-level highlighting. An EPUB chapter ID could help reopen the right chapter. A DOCX paragraph identifier could support another form of location mapping. Those are proposed enhancements requiring data model and consumer changes, not capabilities established by a shared SourceKind type.

## URL conversion and bounded claims

fetchUrlToMarkdown performs a fetch with a named user agent, follows redirects, and uses a thirty-second abort signal. It rejects non-success HTTP responses. It extracts a title with a regular expression, strips script, style, nav, and footer blocks with regular expressions, converts the remaining HTML through Turndown, and rejects output with fewer than one hundred trimmed characters. The length threshold measures resulting text quantity, not factual quality.

A short but useful reference page can fall below the threshold. A long navigation-heavy or irrelevant page can exceed it. Removing selected tags is not a semantic main-content detector. The function also does not visibly implement a network destination policy in this file. Whether URL callers restrict private addresses or enforce other boundaries requires separate source inspection. Do not claim either a confirmed end-to-end protection or a confirmed exploitable gap solely from this conversion helper.

For a controlled extraction evaluation, use saved representative HTML fixtures and clearly separate parser output quality from network-fetch behavior. A fixture can show that a navigation block is removed and a heading becomes Markdown. It cannot prove redirect policy across real network destinations. A network integration test has different prerequisites and risks. This course does not execute either external fetches or dependency installs as part of the opening workbook.

## Independent exercises

### BM-04A: representation ledger

For md, pdf, docx, epub, and url, name the input representation read by extractToMarkdown or its helper, the returned representation, and one original-location detail that is not guaranteed by a plain character offset. Explain why a correct Markdown slice can differ from a currently viewed remote page. Keep current behavior and proposed metadata separate.

### BM-04B: PDF fallback trace

The primary renderer collects one page and then throws. The fallback succeeds with three pages, the middle one blank. Predict whether the primary page remains and whether the last fallback page is numbered two or three. Then change the fixture so every fallback page is blank. State the resulting error code and why retrying embeddings is not the first relevant intervention.

### BM-04C: evidence review

Evaluate these claims: a recognized extension proves valid file content; thirty seconds is a universal bound on all later ingestion work; one hundred characters proves useful source material; URL extraction always refetches the page; no_text_layer triggers OCR. Replace each with a supported statement and identify one additional test you would prioritize for a document type your own learners actually use.

## Hints and milestone

Follow the variable used in the final pages.map expression rather than the name nonEmpty. Distinguish fetchUrlToMarkdown from extractToMarkdown's url branch. The [second review guide](reviews/02-extraction-and-generation.md) contains answers. The milestone is a representation ledger that another engineer can use to locate a citation discrepancy without blaming the wrong stage.
