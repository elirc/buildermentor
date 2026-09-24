# M2: Prompt versions you can trust

**Context.** Every `llm_calls` row stores `prompt_template_version`, e.g. `gen_mcq@1`. The number is a hand-maintained constant (`GEN_MCQ_VERSION = 1` in `llm/prompts/generate.ts`). Nothing forces a bump when the text changes. `GEN_MCQ_VERSION` covers two different prompts (plain and `codeReading`), and purpose `gen_code_reading` is used for both MCQ and recall variants (`items/generate.ts`). In INC-004 the version bump was the only thing that let the owner bisect. Next time someone might forget.

**Ticket.**
> Make `prompt_template_version` identify the exact prompt template that produced a call.
> - Each prompt builder exports `{ id, label, template }`. The version string becomes `${id}@${label}+${hash8}`, where `hash8` is the first 8 hex chars of a SHA-256 of the *template* (with placeholders), not the rendered prompt.
> - A snapshot test fails when a template's hash changes and its `label` didn't, with a message telling the author to bump the label and add a changelog line.
> - `items.generation_call_id → llm_calls.prompt_template_version` lets you list items per prompt version. Add `GET /api/admin/prompt-versions` (owner only) returning counts, error rate and invalid_json rate per version for the last 7 days.

**Constraints.**
- Existing rows keep `gen_mcq@1`. No backfill. The endpoint must handle both formats.
- Hash the template, not the rendered prompt. The rendered prompt contains user content (and you don't want user content in a version id).
- No new dependency for hashing (`node:crypto`).

**Definition of done.** Snapshot test. Changing one word in `genRecallPrompt` makes it fail with a helpful message. The endpoint has an owner-only check, and a test with mocked db rows proves the grouping. `codeReading` variants get distinct ids.

**Explain before touching.**
1. Prompts are template literals with inline `${…}`. How do you get a "template without values" to hash? Pick an approach, and say what it misses (for example, helper functions like `contextBlock` and `DIFFICULTY_PHRASES`).
2. Why is `invalid_json` rate per version a better early-warning signal than error rate? What would each look like for INC-003's PR?
3. The mock provider routes on system-prompt substrings (`providers/mock.ts`). How does your change interact with that? Should the mock route on something else?
4. What is the minimum an interviewer would expect you to say about how prompt changes should be *released* (link to S1)?

Answer: `training/_answers/M2.md`
