# Verifying AI-written changes to ShipShape's LLM code

General ladder: `apprenticeship/curriculum/05-verify-before-trust.md`. This page lists only the checks specific to this repo.

**Build and tests**
- [ ] `pnpm --filter @shipshape/api typecheck` and `test` are green. Paste the counts (38 today with the owner's uncommitted test; 30 on `main`). Fewer tests than before means something was deleted or skipped: find out which.
- [ ] `grep -rn "\.skip\|\.only\|todo(" apps/api/test` is empty.

**The LLM boundary**
- [ ] `grep -rn "\.complete(" apps/api/src` still shows only `callLlm.ts`. Nothing bypasses the gateway.
- [ ] No new `new Anthropic(` without explicit `maxRetries` and `timeout`.
- [ ] Every new retry: write down the layer and count, then multiply across the SDK × `callLlm` × pg-boss. If you can't write the number, reject the change.
- [ ] Usage is **summed** over every billed attempt (INC-002), including attempts that failed validation or were aborted after a response.
- [ ] Timeouts cancel: the signal reaches `client.messages.create(…, { signal })`. A `Promise.race` alone is a red flag (INC-005).

**Model output**
- [ ] No Zod schema was loosened to make a failure rate go down (INC-003). Diff `items/generate.ts`, `study/grading.ts`, `ingest/pipeline.ts` and `packages/shared/src/item-schemas.ts`.
- [ ] Any schema tightened on a type that is also parsed **on read** (`study/attempts.ts`) has a plan for existing rows.
- [ ] Untrusted strings (chunk content, `sourceTitle`, learner answers) are not in any `system:` string (INC-004): `grep -n "system:" -A12 apps/api/src/llm/prompts/*.ts`.

**Fakes and tests**
- [ ] Tests use `setProvider(fake)` / fixtures. Nothing sets `LLM_PROVIDER` or `EMBEDDING_PROVIDER` to a real provider. No test reads `ANTHROPIC_API_KEY`.
- [ ] The fake can actually exhibit the failure the test claims to cover (hang, 529, truncated JSON, out-of-order batches). A test that "covers timeouts" with a fake that resolves instantly covers nothing.
- [ ] Assertions are on behaviour (request count, recorded tokens, inserted rows), not just "didn't throw".

**Placeholders and claims**
- [ ] `grep -rn "TODO\|not implemented\|mock" <changed files>`. Check each comment's claim ("checked individually below", "20s budget", "resumable") against the code under it.
- [ ] A new migration is a new numbered file (`0002_…sql`), is additive, and is mirrored in `db/schema.ts`.
- [ ] The working tree's uncommitted owner files (`README.md`, `rag/retrieve.ts`, `astraupskill/`) are untouched: `git status` before and after.
