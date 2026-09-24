# M1: Offline retrieval eval harness and golden set

**Context.** Retrieval quality decides whether generated items are grounded and whether "Review source" citations make sense. Today nothing measures it. The chunker has property tests (`test/chunker.test.ts`). `retrieve` (`rag/retrieve.ts`) is SQL against pgvector, and the thresholds (`minSim` 0.55 / 0.3, the +0.05 topic boost, top-12 then `limit`) are unexplained constants. INC-001 went unnoticed for four days because no signal existed. The owner is about to switch `EMBEDDING_MODEL` and change `TARGET_TOKENS` from 400 to 250 ("smaller chunks = sharper citations"), and wants numbers before and after.

**Ticket.**
> Build `pnpm --filter @shipshape/api eval:retrieval`, an offline, DB-free harness that:
> 1. chunks the fixture docs with the real `chunkMarkdown`,
> 2. embeds chunks and queries with a pluggable embedder (the mock by default; a recorded-vector file for a real model, loaded from disk, never fetched),
> 3. ranks in memory with the *same* scoring rules as `retrieve` (similarity floor, topic boost, top-k),
> 4. reports recall@1/3/5, MRR and "citation hit rate" (the correct chunk's `headingPath` contains the expected heading) per query and overall,
> 5. exits non-zero if any metric drops more than 5 points below the committed baseline `eval/retrieval-baseline.json`.

**Golden set.** At least 25 queries over `fixtures/replication-notes.md` plus **one new fixture of at least 200 chunks** (more than one embed batch; generate it from repeated, varied sections). Each query has `expectedHeadings[]` and a `kind`: `paraphrase`, `keyword`, `negative` (should return nothing above the floor), or `cross-section`.

**Constraints.**
- Don't duplicate the ranking logic. Extract a pure `rankCandidates(rows, opts)` from `retrieve` and use it in both places (the SQL stays in `retrieve`). There are uncommitted local edits to `retrieve.ts` in the working tree: coordinate, don't clobber.
- The harness must be deterministic: same input, same numbers.
- Real-model vectors are only allowed as a recorded file, with the model name and dimension in its header.

**Definition of done.** The report prints in under 10 s. A baseline is committed. Show the harness catches the INC-001 bug: run it against a jittered embedder and it fails. A one-paragraph README explains how to add a query.

**Explain before touching.**
1. Why can't the eval call `retrieve` directly? What would you have to fake, and what would you then *not* be testing?
2. The mock embedder is a hashed bag of words. Which query kinds will it be unrealistically good or bad at? What does that mean for thresholds tuned on it?
3. How will the `TARGET_TOKENS` 400 → 250 change affect recall@5 *and* the number of `topic_map` LLM calls per book? Predict the direction before running.
4. What is the difference between "the right chunk is retrieved" and "the citation is grounded"? Which one does a learner feel?

<details><summary>Hints</summary>

- `rag/highlight.ts` `splitSentences` + `cosine` give you a sentence-level grounding check for free.
- Store per-query results, not just averages. Regressions hide in averages.
</details>

Answer: `training/_answers/M1.md`
