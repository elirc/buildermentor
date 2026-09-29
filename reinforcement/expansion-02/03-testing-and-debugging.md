# Tests that reject a plausible wrong implementation

## Scenario: valid JSON produces an impossible question

The provider returns two options with IDs a and ` a `, and correctOptionId b. The JSON parser succeeds, and each option has text. The UI cannot select the supposed correct answer. Build separate cases for duplicate normalized IDs and a nonexistent correct ID so one error does not hide the other.

Now let sourceIds contain an ID that was not in the authorized grounding set. A syntactically valid citation is not proof the content is permitted. The lab can reject an out-of-set ID; it cannot prove the allowed set was authorized correctly. That requires a retrieval/ownership test.

## Scenario: the budget dashboard is accurate after overspending

Cap100, spent20, no reservations. Two requests each estimate50 and both read available80 before either writes. Both start, so eventual spend can reach120. Reproduce sequential reservation in the pure model, then describe the actual atomic database operation required for concurrent callers.

Add an underestimated request whose actual cost exceeds its reserved estimate. The ledger should record the actual cost rather than clamp it to the cap. Alerting, future admission, and reservation estimation are separate concerns.

## Investigation method

Start with two competing hypotheses. For each, predict an observation that would be different if it were true. Inspect the smallest relevant boundary before editing. Preserve the original failing input and record whether you observed a symptom, reproduced a mechanism, or merely reasoned about it.

Build three layers of evidence: a pure contract case; the real module or adapter with controlled dependencies; and one user-visible or database-visible outcome. State explicitly which layers you ran. Avoid replacing the boundary under investigation with a mock that already assumes the desired answer.

For timing cases, control a clock or promise rather than sleeping. For data cases, include at least two organizations or two independent entities where relevant. For mutation cases, assert both the returned outcome and unchanged unrelated state. Include a negative test that would reject the tempting shortcut named in the scenario.

After the first passing fix, introduce one small wrong variation in your own lab solution, run the relevant check, and revert only that variation. Keep the failing assertion as evidence that the test can detect the mechanism. Do not seed defects in the application's main working tree.

Write a short handoff: symptom; reproduction input; confirmed cause or remaining hypotheses; smallest change; tests actually run; remaining integration risk. A reviewer should be able to resume without reading your entire chat history.
