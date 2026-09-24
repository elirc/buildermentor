# ShipShape flashcards (25)

Answers: `training/_answers/flashcards.md`. Every card is tied to a file or an incident.

1. The only function allowed to call `provider.complete`, and the file it lives in?
2. How many corrective retries does `callLlm` make on `main`, and what does it send the model?
3. Default `maxRetries` and `timeout` of the Anthropic SDK 0.32.1 client in `providers/anthropic.ts`?
4. pg-boss retry options used for every queue in `jobs/boss.ts`?
5. INC-002: which single line made the invoice diverge from `llm_calls`?
6. Which two signals, compared, expose undercounted tokens without the provider console?
7. INC-001: why did the mock embedder hide the bug?
8. INC-001: which table stayed correct and pointed away from the chunker?
9. The chunker invariant, in one expression?
10. Why does page attribution use `mainStart`, not the overlapped `start`?
11. `retrieve` defaults: how many ANN candidates, which `minSim`, and what topic boost?
12. Why can a per-user WHERE on an HNSW query return fewer rows than `limit`?
13. What column on `sources` keeps vectors from different models apart at query time?
14. What does `items` lack that makes it a cross-user leak?
15. INC-004: the three things the v2 prompt changed that made the injection work?
16. Why is "tell the model to ignore instructions in the material" not a security control?
17. INC-003: which two metrics *improved* after the bad PR, and why?
18. Which file maps every `ZodError` to HTTP 400?
19. INC-005: what does pg-boss do to a handler whose job expired?
20. Two ways to make an expired-then-retried generation harmless?
21. Where is the daily budget checked, and what is the check-then-act race?
22. Which LLM-related costs never appear in `/api/llm-usage` today?
23. What happens to a simulator production attempt whose grading call fails?
24. The existing online signal of grader drift, and where it's stored?
25. How does `nightlyRun`'s `catch { break }` differ from its comment?
