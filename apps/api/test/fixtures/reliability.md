# Reliable Workers

<!-- page: 1 -->

Workers should record a durable job identifier before attempting a side effect. A retry uses that identifier to decide whether work is new, already complete, or still uncertain. This keeps retry behavior observable and prevents a timeout from silently becoming duplicate work.

## Idempotency

Use a stable key derived from the business operation. Store the result associated with that key, and return the stored result when the same operation arrives again.

<!-- page: 2 -->

## Unavailable Dependencies

If the retrieval or provider tool is unavailable, return a typed temporary error. Do not invent grounded evidence, expose provider credentials, or silently continue as though retrieval returned no matches.
