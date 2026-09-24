# ShipShape ladder: the AI-backend lab

Every ticket starts with **Explain before touching**. Write your answers in the ticket's `## My answers` section (add it) *before* you or an agent edit code. Then compare with `training/_answers/<ID>.md`.

| Rung | Ticket | Skill | Est. |
|---|---|---|---|
| Junior | [J1](J1-mcq-semantic-validation.md): semantic validation of generated MCQs | structured output validation, fixtures | 2 h |
| Junior | [J2](J2-meter-embeddings.md): meter embeddings in `llm_calls` | cost accounting | 2–3 h |
| Junior | [J3](J3-code-review-grade-eval.md): stop grader hallucinated credit + eval case | LLM-as-grader validation, eval case | 2 h |
| Mid | [M1](M1-retrieval-eval-harness.md): offline retrieval eval + golden set | RAG quality, evals | 5–6 h |
| Mid | [M2](M2-prompt-versioning.md): content-hashed prompt versions | prompt management | 3 h |
| Mid | [M3](M3-budget-as-a-ceiling.md): budget reserve/settle | cost guardrails, concurrency | 4–5 h |
| Mid | [M4](M4-timeouts-retries-failures.md): one retry policy, timeouts, honest job failures | LLM failure modes, pg-boss | 5 h |
| Senior | [S1](S1-eval-gated-prompt-release.md): eval-gated prompt release | release engineering for LLM features | 3 h doc |
| Senior | [S2](S2-multi-provider-observability.md): multi-provider fallback + LLM observability | reliability, observability | 3 h doc + small PR |
| Senior | [S3](S3-prompt-injection-defense.md): prompt-injection defense for uploads | AI security, multi-tenant isolation | 3 h doc + small PR |

Order: J1 → J3 → J2 → M1 → M2 → M4 → M3, then S3 → S1 → S2. M1 and M2 are the prerequisites for S1.

Running things: `pnpm --filter @shipshape/api test` (about 60 s on this laptop). No test may call a real API. Use `setProvider()` in `apps/api/src/llm/callLlm.ts`, `vi.mock`, and JSON fixtures under `apps/api/test/fixtures/llm/`. Postgres (Docker, port 5439) is not required for any junior or mid ticket.
