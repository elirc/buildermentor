# S2: Multi-provider fallback and LLM observability

**Scenario.** Anthropic has a 40-minute partial outage (529 overloaded) during a Sunday evening when 12 users run interview-loop simulations. Today every grading job fails and the learners see "Debrief generation failed". The owner has an OpenAI key and wants fallback. `OpenAiProvider` exists as a stub (`llm/providers/openai.ts`) and `env.ts` already lists `openai`. The owner also admits they can't answer basic questions: *what's our p95 grading latency? What fraction of calls fail, per provider? What did last week cost per active learner?*

**Your deliverable.** A design doc (≤ 2 pages) at `training/ladder/S2-design.md`, plus one small PR-sized change: implement per-attempt telemetry in `callLlm` (one row or span per provider request, with `provider`, `model`, `attempt`, `status`, `stop_reason`, `latency_ms`, `in/out tokens`, `cost`, and a `request_id` from the provider).

Design questions the doc must answer:
1. **Fallback semantics per purpose.** Grading fallback changes *who judges the learner*. Is a GPT-graded design answer comparable to a Claude-graded one? Generation fallback changes item style. Which purposes may fall back, which must queue, and which degrade to self-grade (the recall path already does, `study/attempts.ts`)?
2. **Routing and a circuit breaker.** When do you switch providers (error-rate window, consecutive 529s), when do you switch back, and where does the state live with multiple API processes?
3. **Structured output across providers.** The contract today is "JSON in text + Zod + one corrective retry" (`callLlm`). Would you move to tool use / JSON-schema output (the unused `jsonSchema: {}` parameter)? What changes in failure modes?
4. **Observability.** Which metrics (RED per purpose and provider, cost per learner per day, invalid_json rate per prompt version, retry rate), which traces (a study submit → grading call → mastery update), and which alerts. Write the alert rules with thresholds and say who gets paged for a personal study app (be honest).
5. **Data handling.** Sending learners' uploaded books to a second provider: what changes (terms, retention, the raw logs in `data/llm/`)?

**Constraints.** No real calls in tests. The fallback provider in tests is a second fake. Budget accounting (M3) must work across providers. The pricing table is keyed by model.

**Pressure questions.**
- Your fallback provider is also degraded (correlated failures happen). What does the learner see after 60 seconds?
- An error-rate alert on a personal app at 3 a.m.: page, or daily digest? Defend it.
- You log prompts for debugging. A user deletes a source (`DELETE /api/sources/:id`). What happens to their text in `data/llm/**`?

Answer: `training/_answers/S2.md`
