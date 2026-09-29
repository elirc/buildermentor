# Contracts, data ownership, and consistency

The tables are **proposed design contracts** for the worked case. They are not migration files, verified production schemas, or a claim that these exact endpoint paths exist. Compare them with the [source map](README.md) before any implementation.

## Data model

| Entity | Identity / candidate key | Important fields | Owner or purpose |
|---|---|---|---|
| Source/Chunk | Scoped source and chunk identity | owner, readiness, model/version, content reference | Authorized grounding input |
| GenerationJob | (owner_id, operation_id) | request fingerprint, state, stage, provider request identity | Durable logical work and retry owner |
| UsageReservation | operation_id | estimate, state, actual usage, reconciliation status | Admission and settlement accounting |
| PracticeItem | item_id | validated payload, source IDs, generation/version provenance | Published result with separate quality evidence |

Distinguish entity identity from operation identity. A record can receive many commands; a retry of one command should not automatically become a new intent. Include scope where it changes meaning. A globally unique-looking ID still needs authorization, and an opaque identifier should not be normalized as if it were human search text.

## Public API examples

| Illustrative endpoint | Input boundary | Accepted outcome | Other outcomes |
|---|---|---|---|
| POST /generations | Authorized topic/source scope and logical operation ID | 202 stable generation job | Budget admission failure, invalid scope, or conflicting reuse |
| GET /generations/{id} | Authorized job identity | 200 queued/running/ready/failed/unknown state | No access to another owner’s request or sources |
| GET /items/{id} | Authorized accepted item | 200 validated payload plus appropriate provenance | Not-ready is distinct from a malformed successful result |

For one write, add literal examples of omitted, explicit null, zero, wrong-type, stale, and unauthorized input where meaningful. Do not collapse them with a truthiness default. Return an outcome that lets the UI distinguish rejection, accepted-but-not-yet-observed work, and an uncertain response. A timeout does not prove the effect rolled back.

## Query and constraint review

Preserve owner/readiness/model predicates when reviewing vector or text-search plans. Proposed job lookup needs scoped operation uniqueness and a bounded pending-work path. Vector-index relevance behavior and its filtering plan require representative evaluation; an index name is not evidence of authorized recall.

Write the actual predicate and order before proposing an index. Compare the read improvement with write/storage cost and use representative data when examining a plan. A complete cursor must match the complete order; a cursor alone does not freeze a changing dataset across requests. An index improves access to data, while a constraint or conditional transition enforces a different kind of rule.

## Consistency worksheet

Fill four rows for the design: authoritative mutation, immediate read after that mutation, another user's projection, and asynchronous notification/progress. For each, state the source of truth, acceptable staleness, and recovery action. Do not label the entire system strongly or eventually consistent without naming which operation the statement concerns.

The invariant to protect is **Generation uses only authorized source material, validates its returned relationships, and accounts for one logical operation without confusing valid structure with factual quality or an estimate with actual usage.**. Identify the exact write predicate, transaction, or durable identity that enforces it. If the rule spans several records, explain why concurrent operations cannot each pass an earlier check and then commit an invalid combination. A transaction boundary and an isolation choice must be examined together.

## Compatibility, retention, and deletion

When adding a field or outcome, describe what an older client or stored object does. A safe proposal can expand readers first, backfill deliberately, and later require the new writer contract; the exact sequence depends on the repository. Do not call a schema sketch a completed migration.

Choose retention separately for authoritative records, command receipts, work intents, audit history, private source material, and cache entries. Expiring a receipt too early can change retry behavior. Keeping every private payload forever can create unnecessary exposure and operating cost. Record the product decision and recovery consequence rather than inventing a universal retention period.
