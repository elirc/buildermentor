# 09: Design generation receipts without rewriting current behavior

## Begin with the actual failure window

Chapter 06 traced the sequential insertion loop in [generate.ts](../../apps/api/src/items/generate.ts). The source shown there does not provide a durable request receipt around the entire operation. This chapter is a design exercise for a proposed capability. It does not claim that BuilderMentor currently has receipt states, a request fingerprint, a reservation table, or an exactly-once protocol.

The motivating case is concrete. A generation request produces several candidates. Some items insert successfully, then a later embedding or insert operation fails. The caller sees failure but may not know which items were stored. A retry can generate new content and compare against a changed bank. Semantic deduplication may help avoid similar items, but it does not identify the retry as the same logical request or return an authoritative result for that request.

Before designing a receipt, decide the product's required outcome. Does a retry need to return the same set of inserted item IDs? May a failed request leave partial items visible? Is the target count a goal or a hard requirement? Can a request be abandoned after provider work begins? These choices determine the state machine. A database table named receipts is not a solution until its transitions and observable promises are specified.

## Define identity and fingerprint separately

A proposed request ID identifies one logical generation attempt across transport retries. A fingerprint describes the semantic inputs that must remain the same for that ID to be reused. For this pipeline, likely inputs include user scope, topic, modality, requested count, difficulty policy, and the chosen generation-contract version. Whether source revisions or retrieved chunk IDs are also part of the fingerprint depends on when the system freezes evidence.

Do not concatenate arbitrary values with a delimiter unless the encoding is unambiguous. A structured canonical representation can preserve field boundaries and types. The design must specify ordering for arrays, treatment of absent versus explicit default values, and normalization of values such as modality or topic ID. Otherwise two semantically identical requests can conflict unnecessarily, or two different requests can collide in the same fingerprint representation.

For a worked example, request R requests two recall items at difficulty two for one user and topic. A transport retry with the same inputs should be recognized as R. Reusing R to request system-design items should conflict rather than silently return the recall result. A new request ID with the same inputs may represent intentional replenishment and should not automatically be suppressed forever. Identity and semantic similarity solve different problems.

## Choose a state machine with recoverable transitions

One possible proposal uses accepted, generating, completed, and failed states, with a lease or ownership token for workers. That is a starting point, not a universal template. The design must say which transitions are durable, which are conditional, and what a second worker does after a timeout. A timeout alone does not prove the first worker stopped. If two workers can both proceed, final acceptance needs a fence or another authority that prevents conflicting completion.

The model call is an external side effect and generally cannot be rolled back by a database transaction. Holding a database transaction open across a long provider call may create operational costs and still fail to make the provider action atomic with storage. A more careful design separates durable intent, provider work, and durable acceptance. It records enough identity to decide whether a late result may still commit.

If the provider supports an idempotency mechanism, that may reduce repeated provider work, but it is a dependency-specific capability to verify. Do not assume it from the presence of a local request ID. A local receipt can guarantee how the application accepts results while still allowing repeated external calls after ambiguous failures. State the guarantee at the acceptance boundary rather than promising exactly one network call without evidence.

## Decide how items and receipts commit

For all-or-nothing visibility, the accepted items and the completed receipt could be written within one database transaction after generation and validation. That proposal must account for the existing item schema, deduplication policy, and any unique constraints. If the transaction fails, neither the result set nor the completed receipt should become authoritative under that design. A retry can then recover from the durable pre-completion state.

For partial-progress visibility, the receipt might record each accepted item and an aggregate status. This allows useful work to survive failures but makes replay semantics more complex. The caller needs to know whether the returned set is final, whether more items may appear, and whether a retry continues or restarts the operation. A receipt that merely stores a count cannot reliably reconstruct the exact item set if later bank changes occur.

Neither design should silently equate requested count with accepted count. Empty stems, semantic duplicates, model output cardinality, and insertion failures remain relevant. A completed receipt might legitimately record fewer accepted items under a best-effort policy. Under an exact-count policy, the worker needs a bounded replenishment strategy and a terminal result when it cannot obtain enough distinct valid candidates. Avoid unbounded retries disguised as persistence.

## Connect receipts to bank capacity

A request receipt and a bank reservation are related but distinct. The receipt answers which logical request produced which accepted outcome. A reservation answers how much capacity is held while generation is in progress. If bank depth is a hard maximum, two requests may need coordinated reservations even when their receipt IDs are different. If depth is a soft target, reservations may be unnecessary overhead.

Consider two accepted requests each seeking two items while the bank has ten and the target is twelve. Distinct valid receipts alone allow both requests to complete, potentially yielding fourteen items. A capacity rule must intervene at reservation or final acceptance if fourteen is forbidden. Conversely, deduplicating the two requests merely because their inputs match could suppress an intentional second replenishment. The design needs explicit product semantics for repeated requests.

Reservations also need recovery. If a worker crashes after reserving slots, another process must determine when those slots can be reclaimed. A lease expiry can permit recovery, but a stale worker may still return. Final acceptance must verify that the reservation is still valid for that worker's token. This is a reasoning exercise about proposed behavior; no such token check is asserted to exist in current generateItems.

## Threats to a simplistic receipt design

A receipt scoped only by a globally supplied request ID can accidentally let one user observe another user's operation if lookup authorization is wrong. A completed result that stores only current bank count can change meaning after other requests insert or archive items. A fingerprint that excludes modality can replay an incompatible result. A lease with no fencing can allow a late worker to overwrite a newer completion. These are design counterexamples, not claims of current vulnerabilities.

Use them to strengthen the proposal before coding. For each counterexample, identify the invariant, the state transition that could violate it, and the authoritative check. For user scope, the invariant might require every receipt lookup and completion to include the owner. For result identity, it might require immutable accepted item IDs. For stale workers, it might require compare-and-swap on a generation token. Naming the check makes the review actionable.

## Independent exercises

### BM-09A: fingerprint contract

Specify a proposed generation fingerprint for the current options and prompt contract. Give two retries that should match and two requests that should conflict when reusing the same request ID. Explain how absent difficulty and explicit difficulty two are treated. State whether evidence is frozen before generation and how that choice affects reproducibility.

### BM-09B: crash table

Create a crash table for before durable acceptance, after acceptance but before provider work, after provider response but before item commit, and after item commit but before the client receives a response. For each, state what a retry reads and which repeated work is allowed. Choose either atomic final visibility or explicit partial progress and remain consistent.

### BM-09C: stale-worker challenge

Worker A's lease expires while its provider call is still running. Worker B acquires the operation and completes. A then returns. Explain what authority prevents A from accepting a conflicting result under your proposal. Then show why an idempotency receipt alone does not enforce a hard bank maximum across two different request IDs.

## Hints and milestone

Separate request identity, semantic fingerprint, worker ownership, capacity, and result identity. They answer different questions. Review guidance is in [review guide 03](reviews/03-model-evaluation-and-capstone.md). The milestone is a coherent proposed protocol with explicit failure windows and a narrower acceptance guarantee than the vague phrase exactly once.
