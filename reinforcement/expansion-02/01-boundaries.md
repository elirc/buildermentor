# Boundary lessons: Generated-data validation and budget reservations

## Shape is only the first layer

Read the generation schemas and the shared payload definitions they extend. Identify which checks establish a string/array shape and which establish meaningful relationships: a correct option must exist, option IDs should be unique, and source references should belong to the permitted grounding set.

The MCQ lab uses a small synthetic payload, deliberately not the full production schema. It validates nonempty text, two to four options, unique IDs, a valid correctOptionId, and source references from an allowed set. It does not establish that the chosen answer is factually correct or that the wording teaches the intended concept.

Separate syntactic validity, semantic consistency, factual grounding, and pedagogical quality. A generated object can pass the first two and still fail the latter two. The existing retrieval-score exercise and evaluation tickets remain necessary; a stricter parser does not replace an evaluation dataset.

## Normalization can change a verdict

Trim option IDs before checking uniqueness. Otherwise a and ` a ` can become duplicates later when rendered or stored. Preserve unknown-field policy explicitly: the teaching validator returns only its named fields. That does not imply every production payload should silently strip extra data rather than reject it.

Record why each rejection occurs in a useful internal error without leaking private source content into logs. A generic user-facing “generation unavailable” may be reasonable, but engineers still need a safe way to distinguish invalid structure from provider failure.

## A budget has in-flight obligations

Read the LLM gateway and usage-accounting boundary. Compare spent, reserved, and available. Two requests that each inspect the same remaining balance can both start before either records usage. A post-hoc counter can accurately report overspending while failing to prevent it.

The budget lab reserves a known estimate before work, then settles with actual cost or cancels the reservation. It uses nonnegative integer cost units, not currency prices or provider billing formulas. If actual cost exceeds the reservation, the model records the spend truthfully even when the cap is exceeded; it does not make the external bill disappear.

## A pure transition is not an atomic transaction

The lab returns a new state and relies on one sequential caller. The real system needs atomic reservation at the authoritative store and a policy for abandoned reservations. A test of the arithmetic cannot prove two processes will not both admit work. Name that storage boundary before describing the cap as enforced.

## Make the boundary visible

For each source trace, record the caller, input representation, validation, state owner, returned value, and visible user consequence. Put a question mark beside every arrow you inferred rather than located. Resolve one question by reading its caller and one by proposing a focused test. A diagram full of accurate filenames can still miss an unhandled outcome.

End with three sentences: the invariant, the failure that would violate it, and the smallest observation that would detect the violation. Use [the source map](README.md) to keep this exercise attached to the actual repository.
