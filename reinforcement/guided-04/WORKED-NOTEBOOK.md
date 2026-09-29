# Runnable worked notebook: Keep the metric definition next to its denominator

This notebook adds three solved examples around the existing `scoreRetrieval` teaching reference. It preserves the earlier unfinished starter. Reading or running these solved examples is study, not an independent completion of that exercise.

## Contract and owner

Inputs are validated arrays of opaque string IDs. k must be a positive safe integer or throw RangeError. Deduplicate retrieved preserving first occurrence, then take at most k IDs as selected. Relevant is a set. hits counts selected relevant IDs. precision is hits/selected.length or zero when selected is empty; recall is hits/relevantSet.size or zero when no relevant IDs exist. Return {selected,hits,precision,recall}. No mutation. This explicit exercise metric differs from metrics that preserve duplicate slots or divide precision by k regardless of returned count.

The [original coding exercise](../interview-03/coding/README.md) contains the complete practice workflow. The [reference source](../interview-03/_interviewer/reference.mjs) is deliberately separate from the starter. The new runner imports that reference and checks the literal expected values printed below; it does not call the live application.

## A slow walk through the main example

Deduplicating s1,s1,s2,s3 gives s1,s2,s3 in first-seen order. With k=2, selected is s1,s2. Only s1 belongs to relevant set {s1,s4}, so hits=1. Precision is1/2 because two distinct IDs were selected; recall is1/2 because the relevant set contains two IDs. Repeating s1 changes neither denominator nor hit count.

**The distinction to retain:** The metric is explicitly distinct-item precision over returned selection, not an unstated universal precision-at-k convention.

Before looking at code, draw the state after each meaningful step. If the operation maintains an index or a set, write what enters it and what its key means. If it makes a transition decision, write the branch order and the first branch that accepts or rejects the input. These two ways of tracing make hidden assumptions more visible than jumping straight from input to final output.

Do not change the expected result merely to match an implementation. When there is a disagreement, return to the written contract. Decide whether the input violates a stated precondition, the expectation misreads a policy, or the implementation fails the rule. Each possibility leads to different corrective work.

## Example 1: Duplicate retrieval before a cutoff

Arguments, in parameter order:

```json
[
  [
    "s1",
    "s1",
    "s2",
    "s3"
  ],
  [
    "s1",
    "s4"
  ],
  2
]
```

Expected returned value:

```json
{
  "selected": [
    "s1",
    "s2"
  ],
  "hits": 1,
  "precision": 0.5,
  "recall": 0.5
}
```

Read the arguments before the result. Identify the entity identity, meaningful order, and boundary values. Then compare every result field, including preserved values and empty collections. A partial assertion can miss the exact distinction the example was chosen to expose.


## Example 2: No retrieved items

Arguments, in parameter order:

```json
[
  [],
  [
    "s1"
  ],
  2
]
```

Expected returned value:

```json
{
  "selected": [],
  "hits": 0,
  "precision": 0,
  "recall": 0
}
```

Read the arguments before the result. Identify the entity identity, meaningful order, and boundary values. Then compare every result field, including preserved values and empty collections. A partial assertion can miss the exact distinction the example was chosen to expose.


## Example 3: Empty relevant set follows the stated zero policy

Arguments, in parameter order:

```json
[
  [
    "s1"
  ],
  [],
  2
]
```

Expected returned value:

```json
{
  "selected": [
    "s1"
  ],
  "hits": 0,
  "precision": 0,
  "recall": 0
}
```

Read the arguments before the result. Identify the entity identity, meaningful order, and boundary values. Then compare every result field, including preserved values and empty collections. A partial assertion can miss the exact distinction the example was chosen to expose.

## Run the worked examples

From this guided block's `examples` directory:

```powershell
node --test check.mjs
```

Three named checks compare complete returned values and confirm that the supplied argument values remain unchanged. The runner freezes input structures recursively, so accidental mutation is also exposed in these fixtures. It uses Node's built-in test and assertion modules and needs no install, server, database, account, or network call.

The reference function is imported from the preceding interview block. If you move this folder independently, preserve that relative relationship or update the import deliberately. The source link and import target are included in the local navigation checks. This runner does not alter or mark your earlier starter as solved.

## Read the implementation after the trace

Write the metric definition before computing it. A distinct set plus a stable prefix prevents repeated IDs from inflating hits, while two explicit denominators make precision and recall answer different questions. Expected time is O(n+r) and space O(n+r), where n is retrieved length and r relevant length. This metric says nothing about whether retrieved text actually supports a generated answer, whether the relevance labels are sound, or whether the caller is authorized to read the chunks.

Now connect the explanation to actual lines in the reference. Mark input validation or assumed preconditions, identity construction, the main decision, output construction, and preservation of caller-owned state. Not every helper has every category. If a category is absent because the contract delegates it to the caller, write that rather than imagining hidden validation.

Compare the first example with each variation. Identify the changed dimension before looking at the new result. The empty or boundary case is not an afterthought: it reveals what the function means when ordinary work is absent or when a threshold is exactly reached. A deterministic tie or scope check can be decisive even when most fields look identical.

## From solved reading to independent practice

Close the reference and reconstruct the main decision in a separate practice file. Keep your first attempt, including its mistakes. Add a fourth fixture that rejects a plausible wrong implementation. Write the expected result before execution and explain why it follows from the contract.

If your code differs from the reference, compare behavior rather than spelling. Another loop, data structure, or decomposition can be valid. State its time and space costs and its effect on clarity. Do not add a framework or dependency merely to make the exercise look more advanced.

## Connect the model back to ShipShape / buildermentor

The project boundary to inspect is authorized retrieval, runtime payload validation, and generation gateway. The model can explain a policy while omitting authorization, persistence, browser interaction, or concurrent execution. Locate the real caller and name the missing guarantee before proposing an application change.

An accurate learning journal can say that the three solved examples ran and matched their expected values. It cannot turn that result into a claim that the application was built, deployed, browser-tested, or verified against an external provider. Record your own source trace and integration evidence separately when you perform them.

## Explain it without the code

Use this speaking sequence: the user wants __; the input identifies __; the function preserves __; the surprising branch is __; the result is __; the real application still needs __. Then have a listener change one input. If you can predict the changed result and identify the decisive step, you have evidence of understanding beyond recognizing the reference.
