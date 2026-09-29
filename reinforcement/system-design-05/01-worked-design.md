# Worked design: Design authorized retrieval and bounded generation as a recoverable workflow

## Start with a bounded user journey

A learner requests practice content, sees queued/running/failed/ready status, receives a validated item grounded in permitted sources, and can retry or reconcile an uncertain provider result without silently duplicating cost.

The invariant is: **Generation uses only authorized source material, validates its returned relationships, and accounts for one logical operation without confusing valid structure with factual quality or an estimate with actual usage.**

Non-goals: Do not build a general autonomous agent platform or assume that adding a vector database establishes relevance, authorization, or answer quality. Keep one bounded retrieval-and-generation slice.

Before choosing infrastructure, write three acceptance examples: an ordinary successful operation, a repeated or conflicting operation, and an unavailable dependency. Define what the user can still do in each case. A phrase such as highly available is incomplete until you name the operation and the behavior allowed when a dependency fails.

## Worked target architecture

This is the teaching design to evaluate, not a deployment inventory. [Source observations](README.md) distinguish what is present from what is proposed.

```mermaid
flowchart LR
    UI[Practice authoring UI] --> API[Authorized generation request]
    API --> Jobs[(Generation identity and budget reservation)]
    Jobs --> Worker[Bounded generation worker]
    Worker --> Retrieval[Scoped retrieval]
    Retrieval --> Sources[(Ready source chunks and model version)]
    Worker --> Provider[Generation adapter]
    Provider --> Validate[Runtime structure and source checks]
    Validate --> Items[(Validated item and actual usage)]
```

Treat retrieval, provider execution, validation, and accepted item publication as distinct stages with a durable operation identity in the proposed design. The API can return a stable job status instead of keeping a browser request open indefinitely. A retry must decide whether to resume the same operation or create new intent; that decision affects both user results and usage accounting.

Authorization belongs before source material reaches the provider or caller. The inspected retrieval query already includes user scope and readiness/model filters. Preserve those constraints when adding caching or a separate index. A shared retrieval cache keyed only by query text could undo the query's isolation. Reindexing also needs model/version compatibility and deletion propagation rules.

A budget estimate is a reservation, not an actual bill. Admit concurrent work at an authoritative atomic boundary that counts outstanding holds. Settle against observed usage, including overruns, and reconcile operations whose provider result is unknown. Hiding an overrun by clamping actual cost makes the ledger less truthful without making the external request cheaper.

Validate the returned item before publishing it: required fields, option identity, correct-option membership, and allowed source references. Then evaluate support and quality separately. A schema-valid question can still be factually wrong. Keep fixture runs, synthetic retrieval metrics, and live-provider evaluations as different evidence sets.

## Read the diagram as a set of obligations

For each arrow, state the caller, trust context, timeout or transaction boundary, and observable outcome. Label a database write differently from a notification hint or a local draft update. A line crossing into a worker or provider is a potential failure window; it does not inherit atomicity from an earlier database transaction.

Choose one authoritative record for each decision. Derived caches and UI projections can be rebuilt only if the source of truth and reconstruction policy are clear. A read replica or cached response can be appropriate for some reads while being inappropriate for the admission decision that protects the invariant. Name that distinction before adding either component.

## First implementation slice and later growth

The first proposed slice should support the bounded journey with the existing architecture wherever possible. Include contract validation, authorization, the decisive state transition, a truthful response, and the focused regression that rejects the named failure. If the existing code already meets the behavior, the useful work is characterization and evidence rather than replacement.

Scale in response to a specific bottleneck. More stateless API instances may help request handling while leaving a hot row, connection limit, provider quota, or downstream queue unchanged. A queue can smooth a burst but cannot make sustained arrival exceed processing capacity indefinitely. A cache can reduce eligible reads but adds identity and freshness obligations.

Explain one alternative that could be correct under different requirements. Use the [decision record](05-design-decisions.md) to state the cost of your choice and the observation that would make you reconsider it. The goal is a design another engineer can challenge with a concrete failure, not the largest possible collection of boxes.
