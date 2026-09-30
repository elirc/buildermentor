# Decision record and worked design journal

## ADR: the boundary chosen for this case

**Status:** proposed teaching decision, not an approved application migration.

**Context:** A learner requests practice content, sees queued/running/failed/ready status, receives a validated item grounded in permitted sources, and can retry or reconcile an uncertain provider result without silently duplicating cost.

**Required invariant:** Generation uses only authorized source material, validates its returned relationships, and accounts for one logical operation without confusing valid structure with factual quality or an estimate with actual usage.

**Decision:** Use a bounded generation workflow with explicit source scope, durable operation status, and usage reconciliation.

**Alternative considered:** Use a bounded synchronous server workflow that persists the operation identity before calling the provider and exposes status reconciliation after a timeout. It reduces scheduling complexity for reliably short work, but occupies request capacity and still needs recovery. Move to queued execution when duration, bursts, or provider limits demand it.

**Pitfall to reject:** Call a provider directly from the browser and treat any parseable JSON as ready content with a known cost.

**Cost accepted:** The design needs status transitions, provider correlation, budget holds, validation failures, and an operational path for uncertain usage/results.

**Revisit trigger:** Increase worker count only when provider quotas, budget admission, retrieval capacity, and measured service times allow it; add retrieval infrastructure based on observed quality/latency needs.

An alternative can become appropriate under a different workload or requirement. The purpose of the record is to make that change legible. A trigger should refer to measured contention, an operating requirement, a query/evaluation result, or a clear product constraint—not a preference for a more fashionable architecture.

## Worked journal: a fictional design-learning entry

The following paragraph is a teaching narrative, not a claim about the user's work or a new production incident.

I first put retrieval and generation inside one box called AI. Splitting the box exposed four independent questions: which material is allowed, whether the provider ran, whether the payload is structurally valid, and whether the answer is supported. The budget exercise added a fifth: whether the result is known well enough to settle usage. The clearer design uses more explicit states but makes both user messages and recovery actions more honest.

My next step would be to turn the strongest claim into a falsifiable example. I would state the initial values, put the competing action or failure at a specific boundary, and identify what must remain unchanged. If the source already implements the desired mechanism, I would characterize that behavior and preserve its evidence rather than propose a replacement just to make the exercise look larger.

I would also separate three levels of confidence: the diagram appears coherent, the code contains a relevant mechanism, and an executed test demonstrates the claimed outcome. Each is useful, but they are not interchangeable. The capacity worksheet supplies another kind of evidence: arithmetic under explicit assumptions. It does not fill in a missing benchmark or prove a service meets a latency objective.

## Write your own decision journal

Record the first design you considered, the concrete counterexample that changed it, and the simpler boundary you can now explain. Include one downside of the chosen design. Then change a requirement—higher contention, stricter freshness, a second process, revoked access, or an unavailable dependency—and explain whether the decision still holds.

Keep the actual source observation next to any claim about existing behavior. Label proposed APIs and schemas as proposed. If you later discuss this in an interview, distinguish reading, modeling, implementation, and runtime verification, and identify the artifacts you personally produced.
