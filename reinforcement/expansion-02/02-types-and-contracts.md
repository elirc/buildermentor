# Types, runtime values, and compatibility

Model UntrustedGeneratedValue as unknown until validation returns a validated MCQ. The output type should not grant factual correctness or user authorization merely because fields exist. Consider separate types or labels for validated, evaluated, and approved-for-serving content.

Define option IDs and source IDs as different identities. A string belonging to a source set does not necessarily prove ownership; the allowed set must itself come from an authorized retrieval boundary. Describe where that set is built.

For budgets, distinguish estimated, reserved, and actual units. Define reserve outcomes as admitted, duplicate, or denied; settlement for an unknown reservation must not fabricate a release. Keep integer-unit names explicit so a future cost conversion does not silently mix token counts with money.

## Contract worksheet

Write five concrete examples before coding: valid input, missing input, explicitly empty input, wrong primitive type, and a value valid yesterday but stale now. Record whether each is rejected, normalized, ignored, or accepted with a distinct outcome. “TypeScript catches it” is insufficient for JSON, browser storage, events, or a database row returned through an unchecked cast.

Use a discriminated union for outcomes that require different UI behavior. In a TypeScript practice file, make a consumer switch exhaustive and demonstrate which new variant should force a review. In GitJira, use its JSDoc and schema conventions rather than converting the project. Keep proposed type snippets in your practice work until you have verified the actual application contract.

Choose one backwards-compatibility risk: an old caller omits a new field, a saved object has an older shape, or an older client interprets a new outcome as success. Describe a migration or fallback and a test using an old fixture. A renamed property is a contract change even when all currently compiled callers are updated.
