# ShipShape technical questions (20)

Answer out loud in about 2 minutes each, then check `training/_answers/technical-questions.md`.

**LLM integration**
1. Walk through everything `callLlm` does for one `gen_design` call, in order. Where does money get spent, and where does it get recorded?
2. `tryParseJson` strips fences and falls back to "first `{` to last `}`". Name two ways that salvage can accept output it shouldn't, and what catches them.
3. The corrective retry sends the model its own invalid output plus the Zod issues. When does that work, and when is it just paying twice for the same failure?
4. Why is grading at `temperature: 0` and generation at 0.7 (`callLlm` default by `purpose`)? What does temperature 0 *not* guarantee?
5. (React) `apps/web/src/pages/SimRunner.tsx` polls `GET /api/simulator/:id/debrief` every 2.5 s until `status === "ready"`, and `Library.tsx` polls sources until ready or failed. What does each learner see if the `grade-production` job exhausts its pg-boss retries? Fix it on both the API and UI sides.

**RAG and data**
6. The chunker guarantees `md.slice(charStart, charEnd) === content`. Which user-facing feature depends on that invariant, and what breaks if chunks were normalized (whitespace-collapsed)?
7. Page attribution uses the first *new* content offset, not the overlapped start. Why?
8. `retrieve` asks for the top 12 by cosine, then filters by `minSim`, boosts topic hits by +0.05, and cuts to `limit`. What happens to recall when 30 users' chunks share the HNSW index and the WHERE filters by `user_id`?
9. `sources.embedding_model` is part of the retrieval WHERE clause. What incident does that prevent, and what does `scripts/reembed.ts` do about it?
10. `items` has no `user_id`. Defend the design, then attack it.

**Jobs and failure handling**
11. Count the worst-case provider requests for one `generate-items` job. Which layers contribute?
12. What does pg-boss 10 do when a job exceeds `expireInSeconds`? What does your handler need to be safe?
13. `gradeLoopAndDebrief` catches grading errors per attempt and completes the job. What does the learner see if Anthropic is down?
14. `nightlyRun` does `catch { break }` in the top-up loop. What is the comment's claim, and what does the code actually do?

**API and testing**
15. Why does a corrupt stored item currently produce HTTP 400, and why is that dangerous for on-call?
16. How would you test `callLlm`'s retry and usage accounting without a database or network? Name the seams in this codebase.
17. The 30 committed tests are all pure functions. Which three untested modules would you cover first, and with what kind of test?

**Security and operations**
18. List every place untrusted text enters a prompt in this repo. Which one is most dangerous, and why?
19. `POST /api/sources` with a URL body. What can an attacker make the server fetch? What would you change?
20. `/api/llm-usage` reports today's cost. Name two ways it can be wrong today, and how you'd make it trustworthy.
