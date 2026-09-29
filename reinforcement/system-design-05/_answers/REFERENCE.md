# Reference reasoning: ShipShape / buildermentor

Attempt the [design interview](../06-interview-lab.md) first. This is one defensible direction, not a unique correct architecture or a production patch.

## The core answer

Use a bounded generation workflow with explicit source scope, durable operation status, and usage reconciliation. The invariant remains: **Generation uses only authorized source material, validates its returned relationships, and accounts for one logical operation without confusing valid structure with factual quality or an estimate with actual usage.**

Treat retrieval, provider execution, validation, and accepted item publication as distinct stages with a durable operation identity in the proposed design. The API can return a stable job status instead of keeping a browser request open indefinitely. A retry must decide whether to resume the same operation or create new intent; that decision affects both user results and usage accounting.

Authorization belongs before source material reaches the provider or caller. The inspected retrieval query already includes user scope and readiness/model filters. Preserve those constraints when adding caching or a separate index. A shared retrieval cache keyed only by query text could undo the query's isolation. Reindexing also needs model/version compatibility and deletion propagation rules.

A budget estimate is a reservation, not an actual bill. Admit concurrent work at an authoritative atomic boundary that counts outstanding holds. Settle against observed usage, including overruns, and reconcile operations whose provider result is unknown. Hiding an overrun by clamping actual cost makes the ledger less truthful without making the external request cheaper.

Validate the returned item before publishing it: required fields, option identity, correct-option membership, and allowed source references. Then evaluate support and quality separately. A schema-valid question can still be factually wrong. Keep fixture runs, synthetic retrieval metrics, and live-provider evaluations as different evidence sets.

## The failure answer must name the boundary

Use a fake provider for deterministic timeout-after-work and malformed-payload cases, but label it fixture evidence. Plan an integration check for competing budget admission and source-owner isolation. Keep a small labeled evaluation set for quality; unit schema checks and toy precision/recall cannot substitute for it.

Reject an explanation that replaces this with a technology name. A queue does not by itself decide ownership, a transaction does not automatically include an external effect, and a cache key does not enforce authorization. Ask the learner to put the failure between two concrete steps and show the accepted, rejected, and unchanged state.

## Capacity and tradeoff answer

Six ideal workers at two seconds each provide3 jobs/s; one new job/s leaves2 jobs/s to drain the queue. Provider quotas, token limits, variance, retries, and budget reservations can invalidate the ideal estimate. The average of2 requests in flight does not imply that a two-worker pool meets a tail-latency target.

The accepted cost is: The design needs status transitions, provider correlation, budget holds, validation failures, and an operational path for uncertain usage/results. The revisit trigger is: Increase worker count only when provider quotas, budget admission, retrieval capacity, and measured service times allow it; add retrieval infrastructure based on observed quality/latency needs.

Accept alternatives that meet the same clarified contract and expose their costs. Do not reward unnecessary components or a fabricated production traffic number. The strongest follow-up asks what requirement would make this answer wrong and how the candidate would detect that change.

## What counts as completion

The learner can explain one happy path, one competing or failed path, the authoritative data identity, and one calculation with units. They can name the difference between inspected source and proposed design. An application guarantee still needs the corresponding runtime evidence. Historical tests remain historical; no new application verification is implied by reading these notes.
