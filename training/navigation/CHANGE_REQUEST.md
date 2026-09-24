# Change request: "Why was this question generated?" panel

> **From the owner:** When a learner taps "Why this question?" on any item, show where it came from: which prompt version produced it, which of *their* source passages grounded it (with highlight), when it was generated, and whether the grounding source still exists. If the item was grounded on a source they can't see, say "grounded on another learner's material" and nothing more. Also add a "Report this question" button that retires the item **for that learner** and records the reason for the owner.

**Before an agent writes any code**, write down (≤ 1 page):
1. **Placement:** which route file and function get the endpoint(s), which service module, and which web page or component. Name them.
2. **Data:** what already exists that you can join (hint: follow `items.generation_call_id` and `items.source_chunk_ids`), and what new table or columns you need for per-learner reports. Write the migration file name and whether it is additive.
3. **Privacy:** exactly which fields can cross the user boundary. Which existing function already implements the "only chunks you own" rule, and should you reuse it?
4. **Tests:** list the tests, and what each fakes (db, provider). Which case proves nothing leaks from another learner's source?
5. **Failure modes:** the source was deleted (`DELETE /api/sources/:id` strips `source_chunk_ids`); `generation_call_id` is null (seed or legacy items); the raw log file under `data/llm/` is missing.
6. **What you will *not* expose,** and why (hint: what is in the raw log and in `llm_calls.input_summary`?).

Reference placement: `training/_answers/navigation-change-request.md`.
