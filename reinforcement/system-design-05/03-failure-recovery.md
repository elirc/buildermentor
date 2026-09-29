# Failure and recovery: ShipShape / buildermentor

This is a tabletop and integration-planning lab. It introduces no deliberate application defects and does not run infrastructure.

## Worked timeline

| Event or failure point | Authoritative/durable state | User or worker consequence |
|---|---|---|
| Two jobs seek the same remaining allowance | Both estimates exist as proposed intent | No reservation until atomic admission |
| One job is admitted and calls the provider | Reservation is held | UI shows running |
| Provider performs work but response is lost | Actual usage/result may be unknown | Do not assume cancellation means zero spend |
| Reconciliation obtains the outcome | Settle actual usage and validate payload | Publish only an accepted valid item |
| Source access is revoked or content deleted | Future reads/retrieval must enforce current policy | Define cache and stored-result retention/deletion behavior |

The invariant across the timeline is **Generation uses only authorized source material, validates its returned relationships, and accounts for one logical operation without confusing valid structure with factual quality or an estimate with actual usage.**. Mark which transitions are atomic, which are observations, and which can be delivered again. A repeated message and a repeated effect are not the same thing. Selection, claiming, execution, committing, and acknowledging should remain separate words until the actual implementation proves they share a boundary.

## Focused proof plan

Use a fake provider for deterministic timeout-after-work and malformed-payload cases, but label it fixture evidence. Plan an integration check for competing budget admission and source-owner isolation. Keep a small labeled evaluation set for quality; unit schema checks and toy precision/recall cannot substitute for it.

Preserve the fixture and initial state. Inject one failure at a named point, inspect all relevant effects, then recover using the same logical identity when the contract requires it. A test that only checks an exception can miss leaked durable changes. A test that mocks the critical repository may assume the property it was intended to establish.

## Three additional disturbances

**Dependency unavailable:** choose the dependency this design actually needs. Specify whether the operation fails, queues durably, serves a permitted stale read, or continues in a reduced mode. Define a bound on fallback work so recovery does not overload the next dependency.

**Duplicate or reordered input:** reuse an operation/event identity and vary delivery order. Explain which replays are harmless, which conflicting payloads must be rejected, and which outcomes require reconciliation. Do not promise exactly-once transport when the guarantee is really one durable effect per accepted identity.

**Old worker or client resumes:** let an earlier owner finish after scope, revision, session, or lease ownership changes. Identify the check at application/commit time that prevents obsolete work from taking ownership. Cancellation at launch is not enough to explain this case.

## Recovery and observability

Track queue age, provider duration/failure classes, validation rejection reasons, unauthorized-source attempts, estimated versus actual usage, and labeled quality results separately. Avoid recording full private source content in ordinary metrics/logs.

Set a hypothetical recovery objective for the authoritative dataset and a separate one for rebuildable projections. State the allowable data-loss window (RPO) and time to useful restored service (RTO), then describe a restore rehearsal that could measure them. Do not claim those objectives are achieved merely because a backup command exists.

After a restore, decide how outstanding receipts, delayed events, and external effects reconcile with the restored state. A database restored to an earlier point can forget a previously accepted operation while an external effect still exists. The recovery plan needs that case, not only row counts after restoring a file.

## Handoff artifact

Write one page containing the failure trigger, expected durable state, exact identity used on retry, distinguishing observation, recovery action, and remaining uncertainty. A teammate should be able to tell whether your evidence comes from source reading, a pure model, a database exercise, or an external integration. Human learning and runtime guarantees remain separate assessments.
