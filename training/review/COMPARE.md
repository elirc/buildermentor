# Compare: my review vs the model review

Fill this in *after* writing `MY_FINDINGS.md` and *before* re-reading the code.

| # | Model finding (from _answers/review.md) | Did I find it? (yes / partly / no) | My severity vs model's | If missed: what did I look at instead? |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| … | | | | |

**Findings I had that the model didn't** (and whether they hold up on a second read):

**The pattern behind my misses.** Pick one or two:
- [ ] I reviewed code line by line, but didn't trace data *across* files (e.g. upload → chunk → prompt → item → another user's session)
- [ ] I trusted comments and docstrings ("20s budget", "checked individually", "resumable")
- [ ] I didn't count retries across layers (SDK → callLlm → pg-boss)
- [ ] I treated the mock provider as representative of the real one
- [ ] I didn't ask "who pays for this call, and who notices if it's wrong?"
- [ ] I skipped the SQL and schema
- [ ] other:

**One habit I'll use in the next review:**

**Score:** CRITICAL/HIGH found ___ / ___ · total found ___ / ___
