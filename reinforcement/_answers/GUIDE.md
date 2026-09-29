# Sealed reasoning: ShipShape / buildermentor

Read after writing your own attempt. This guide answers only the new reinforcement exercises; it does not disclose the existing incident solutions.

## Hand calculations

Gold a,b with predictions a,x,b and k=2 selects a,x. Hits=1, precision=1/2, recall=1/2, reciprocalRank=1. Predictions x,a,b produce the same precision/recall but reciprocalRank=1/2. The third prediction b is outside the selected window and does not score.

Deduplication happens before taking k in this contract. Thus a,a,b at k=2 selects a,b. That choice must be stated because an evaluator that counts duplicate rank slots would produce different numbers.

No predictions gives precision 0 and reciprocalRank 0. Empty expected gives recall null, keeping “no denominator” distinct from “retrieval missed all relevant items.” A report must say how null cases affect aggregation.

## Transfer judgment

Similarity is a ranker input, not automatically calibrated answer quality. Offline fixtures can detect a ranking or plumbing regression. They do not establish production retrieval relevance, provider behavior, grounded explanation quality, or data isolation on their own.

Returning every chunk can increase recall while harming precision and resource use. Report per-case evidence and the relevant trade-off instead of optimizing one number without a user outcome.

## Reference limits

`reference.mjs` implements the simplified contract in this pack. It is not a production patch or a recommendation to replace existing library behavior. The app transfer requires its own tests, source review, and runtime evidence.
