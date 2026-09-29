# Foundations: Evaluation arithmetic and evidence-backed AI quality claims

## Score a claim before repeating it

Read `rankRetrievedRows` and `retrieveWithDeps` in the current `rag/retrieve.ts`. Identify minimum similarity, optional topic boost, deterministic tie-breaking, and the dependency seam for embeddings/querying. This source is newer than some earlier report descriptions; use the file you actually inspected.

Make a distinction table: provider similarity score, presence of a relevant chunk in retrieved results, correctness of the generated answer, and appropriate tenant access. None is a synonym for the others.

## Calculate manually

Gold relevant IDs are a,b. Ranked predictions are a,x,b and k=2. Write the selected set, hits, precision, recall, and reciprocal rank. Repeat with x,a,b. Which metrics change? Then repeat with no predictions and with an empty gold set.

The lab uses an explicit policy for empty gold: recall is null because no relevant-item denominator exists. Precision is zero when no predictions exist. Other eval systems can choose other conventions; the important skill is stating the convention before reporting a score.

## Inspect a false confidence path

In `SimRunner.tsx`, read the grading/debrief polling condition. Does a ready response establish that learning quality is high, or merely that a workflow finished? Read the existing retrieval tests and identify which parts are mocked. List one quality claim those tests cannot support.

Before the lab, write a five-case golden set on paper: clear match, irrelevant return, relevant result below k, duplicate result, and no relevant source. Use synthetic IDs only; no live provider is needed.

## Before you code

Write one prediction you are least sure of and name the smallest observation that would settle it. Distinguish a fact you read in source from behavior you actually ran. Use the source map in [README](README.md) to check the exact files.
