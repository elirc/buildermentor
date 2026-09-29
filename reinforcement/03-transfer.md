# Transfer the idea into ShipShape / buildermentor

## Build a small offline evaluation report

Use the dependency seam in `retrieveWithDeps` and the actual ranker to run five explicit fixture cases. Keep the scoring policy next to the report, including deduplication-before-k and empty-gold handling. Preserve deterministic IDs so a mismatch can be investigated.

Add a held-out sixth case only after writing your first change proposal. Compare per-case results before reporting an average. If you calculate macro recall, exclude null recalls and report the count excluded; do not silently treat them as zero or one. Explain why micro and macro aggregation answer different questions.

Connect this evidence to the existing J3/M1 eval tickets. A better fixture score may justify a candidate change, but does not validate live embeddings or generated explanations. Record mocked dependencies and keep access-control tests separate.

Deliver fixtures, per-case score table, one caught ranking regression, and a paragraph stating exactly which quality claim remains unverified. No live model calls are needed.

## Review a proposed change

An agent announces “100% retrieval accuracy” from one passing mocked test. Ask for the metric definition, denominator, dataset, top-k, duplicate policy, and held-out cases. A second agent improves recall by returning every chunk; explain what happens to precision, latency, and context size.

## Evidence boundary

Work in your own practice branch or isolated workspace and inspect existing changes first. Do not switch or reset the owner's working tree. Describe any uncommitted source your exercise depends on; a worktree from HEAD does not include it. Use the existing package scripts after reading their targets. Run one repository at a time, with disposable fixtures for data tests. The authoring pass supplied exercises, not these application changes.

For a TS repository, sketch the input/output types and one discriminated union before implementation. Name which invalid input still needs runtime validation. For GitJira's JS code, use its existing JSDoc/shared-schema conventions instead of converting the app to TypeScript.
