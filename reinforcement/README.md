# 09. ShipShape / buildermentor: reinforcement practice

Make retrieval quality measurable with a tiny offline scoring exercise before the larger evaluation and model-cost tickets.

## What this adds

The existing J3/M1 work introduces eval cases and retrieval quality. This pack supplies the missing arithmetic practice: deduplication, top-k boundaries, zero denominators, precision versus recall, and why a scored fixture is not proof of live-model quality.

This pack complements the existing material below. Start after its basic orientation or on-ramp, before the advanced incidents. Source references describe files inspected on 2026-09-26; record your current commit and working-tree differences before transferring an exercise into the app. New lab contracts are explicitly simplified teaching contracts, not claims about existing product behavior.

- [training/README.md](<../training/README.md>)

## Four sessions, about 4–6 hours

| Session | Work | Evidence to keep |
|---|---|---|
| 1 · 45–60 min | [Foundations](01-foundations.md): read the named files and make predictions | Your annotated data flow and prediction table |
| 2 · 60–90 min | [Isolated lab](02-lab.md): implement the starter and add a boundary test | Failing result, passing result, and your explanation |
| 3 · 60–90 min | [Transfer and review](03-transfer.md): plan and, in your own practice branch, implement one small app change | A focused diff and the relevant app-level evidence |
| 4 · 45–60 min | [Checkpoint](CHECKPOINT.md): retrieval practice and a short defense | Score, limits of evidence, and one repeat date |

If setup blocks app work, finish the dependency-free lab and source-reading tasks. Mark the app transfer pending; lab success does not verify a React component, database, or deployed service.

## Source map

- [apps/api/src/rag/retrieve.ts](<../apps/api/src/rag/retrieve.ts>)
- [apps/api/test/ingest-retrieval.test.ts](<../apps/api/test/ingest-retrieval.test.ts>)
- [apps/web/src/pages/SimRunner.tsx](<../apps/web/src/pages/SimRunner.tsx>)
- [apps/api/src/llm/callLlm.ts](<../apps/api/src/llm/callLlm.ts>)
- [training/README.md](<../training/README.md>)

## Concepts to revisit when stuck

- [15-llm-features-in-production.md](<../../opusorganize/apprenticeship/curriculum/15-llm-features-in-production.md>)
- [05-verify-before-trust.md](<../../opusorganize/apprenticeship/curriculum/05-verify-before-trust.md>)

The [shared practice protocol](../../opusorganize/junior-reinforcement/PRACTICE_PROTOCOL.md) explains evidence, Git hygiene, and when to use an agent. Keep answers closed until your own attempt is written. Your personal learning status starts **not assessed**.
