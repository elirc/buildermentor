# 09. ShipShape / buildermentor: system design

**Design case:** Design authorized retrieval and bounded generation as a recoverable workflow.

This track adds a focused system-design route to the [existing reinforcement pack](../README.md), [interview practice](../interview-03/README.md), and [worked learning material](../guided-04/README.md). It preserves them all. Start with one user journey, one hard invariant, and one failure timeline; then justify each component you add.

## Study route

| Step | Material | Artifact to produce |
|---|---|---|
| 1 | [Worked architecture](01-worked-design.md) | Explain authority and every arrow |
| 2 | [API and data contracts](02-contracts-data.md) | Request examples, keys, consistency rules |
| 3 | [Failure and recovery lab](03-failure-recovery.md) | Crash/race trace and proof plan |
| 4 | [Capacity and scaling](04-capacity.md) | Reproduce arithmetic and challenge assumptions |
| 5 | [Decision record and journal](05-design-decisions.md) | Defend one choice and a revisit trigger |
| 6 | [Timed interview](06-interview-lab.md) | A coherent forty-five-minute design |
| Review | [Separate reference notes](_answers/REFERENCE.md) | Compare guarantees, not diagram size |

The [shared design guide](<../../../opusorganize/junior-reinforcement/system-design-05/DESIGN-METHOD.md>) covers requirements, consistency, ownership, caches, queues, storage, recovery, and communication. The [all-project route](<../../../opusorganize/junior-reinforcement/system-design-05/README.md>) gives the progression across all ten cases.

## What the inspected source establishes

The retrieval query filters sources by user_id, ready status, and embedding model before taking up to12 candidates. Ranking applies a minimum score and optional topic boost, then returns the requested limit. Retrieval failures become a retrieval_unavailable API error. These are source observations; they do not establish live-provider quality, cost enforcement, or factual correctness.

- [apps/api/src/rag/retrieve.ts](<../../apps/api/src/rag/retrieve.ts>)
- [apps/api/src/llm/callLlm.ts](<../../apps/api/src/llm/callLlm.ts>)
- [apps/api/src/items/generate.ts](<../../apps/api/src/items/generate.ts>)
- [apps/web/src/pages/SimRunner.tsx](<../../apps/web/src/pages/SimRunner.tsx>)

Everything labeled proposed, design contract, target architecture, exercise load, or journal is teaching material. Diagrams show a worked design, not an assertion that every depicted component is deployed. API paths, fields, and storage keys below are illustrative contracts unless the source observation explicitly says otherwise. No migration or application implementation is performed by this track.

**Invariant to defend:** Generation uses only authorized source material, validates its returned relationships, and accounts for one logical operation without confusing valid structure with factual quality or an estimate with actual usage.

Human mastery remains unassessed. A correct capacity calculation or a source trace does not establish production throughput or complete a learner's design defense.
