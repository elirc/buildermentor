# Sealed reasoning guide

Attempt both labs and write the investigation hypotheses before reading. These answers concern only this expansion, not the existing Opus incidents.

## Validate relationships after normalization

Trim the stem, option IDs, and option texts; require nonempty values. Check option count and normalized-ID uniqueness. The correct ID must match one normalized option. Deduplicate source references after checking every reference belongs to the supplied allowed set. Return only the explicitly defined fields.

These checks catch an unusable answer key and disallowed identifiers. They do not determine whether the answer is true, whether the cited passage supports it, or whether the allowed source set was built with correct ownership. Keep those separate tests and evaluations.

## Reserve before admitting work

Available units are cap minus spent minus all current reservations. A duplicate reservation ID returns duplicate without allocating twice. Insufficient available units returns denied with unchanged state. Accepted reserve creates a new reservation map.

Settlement removes a known reservation and adds actual units to spent. Actual may exceed the estimate and cap; the model records that fact, then future reservations will be denied until policy changes. Cancellation releases a known reservation without adding spend. Unknown IDs are rejected so a missing reservation cannot silently distort the ledger.

## Production limits

The model serializes transitions through one in-memory caller and cannot establish database atomicity. It also cannot determine whether an abandoned external request incurred a bill. A durable implementation needs operation identity, reconciliation, and authoritative usage evidence. A good capstone names that boundary rather than claiming a pure arithmetic test enforces a real spending ceiling.

## Compare mechanisms, not spelling

For each difference from the reference, classify it as another valid implementation, a violated contract, or an assumption absent from the exercise. Show a concrete input for the second category. If you cannot produce one, do not call a stylistic preference a correctness defect.

Return to the application source before adopting a model. The reference deliberately omits infrastructure guarantees that would require browser, database, or provider evidence. It is an executable explanation, not a production patch.
