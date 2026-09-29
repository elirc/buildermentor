# Sealed capstone and review notes

Reject a fix that treats valid JSON as sufficient, checks uniqueness before normalization, or trusts any source ID supplied by the model. Require a semantic-invalid fixture and separate quality/ownership evidence.

For budget work, reject read/check/write admission without an atomic boundary and reject clamping actual usage to hide an underestimate. Ask how duplicate IDs, cancellation, and crash recovery interact with provider-side effects. The learner should state what the offline fixture establishes and which real-provider claims remain untested.

## Assess a learner's explanation

Ask for the actual input and observable result, then change one assumption. A strong explanation adapts the test or identifies a missing product decision. A weak explanation repeats the reference implementation without explaining why its boundary belongs there.

Do not award runtime evidence for a written plan. Keep “source supports this,” “model reproduced this,” and “application reproduced this” as separate statements. If an existing implementation already handles a scenario, the useful contribution may be a test and a clearer contract rather than another fix.
