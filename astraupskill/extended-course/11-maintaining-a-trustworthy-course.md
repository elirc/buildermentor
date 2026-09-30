# 11: Maintain the evidence when the application changes

## A course can become stale while every link still works

The source links in this workbook are useful because they lead to real files in the checkout. Their existence does not guarantee that the surrounding explanation remains correct after future changes. A method can keep its name while changing the order of filtering, the shape of a prompt, or the conditions for insertion. Maintaining a technical course therefore requires behavioral review in addition to link checking.

Use [retrieve.ts](../../apps/api/src/rag/retrieve.ts), [chunker.ts](../../apps/api/src/rag/chunker.ts), and [generate.ts](../../apps/api/src/items/generate.ts) as the opening maintenance set. Each contains a small number of decisions that support many lessons. The retrieval floor and candidate limit affect ranking examples. The chunker's mainStart attribution affects page explanations. The generation map affects prompt exposure, while the insertion loop affects partial-progress and deduplication claims. A change in one of these locations can require several teaching updates.

The purpose of a source hash in a course manifest is to identify the version of a file that was inspected. A changed hash is a review signal, not proof that the course is wrong. Formatting alone can change the hash. Conversely, an unchanged source file does not prove every dependency behaves identically if package versions or caller policies changed. Treat hashes as a navigation aid for review, not a substitute for understanding the contracts.

## Work a maintenance example

Imagine a future change moves the topic adjustment into the candidate query and orders by adjusted score before applying the twelve-row limit. The file may still export retrieve and rankRetrievedRows, and all Markdown links may remain valid. The old thirteenth-row counterexample would no longer describe that new candidate policy. A maintainer must update the current-behavior explanation, numerical examples, model correspondence, and relevant review answers together.

Do not simply delete the counterexample. It can remain valuable as a historical comparison if labeled clearly and placed where readers will not mistake it for current behavior. The new course should explain what guarantee changed and what new tests establish. If only the prose changes but the educational model still embodies the old policy without a label, learners will receive contradictory instruction from two supposedly authoritative artifacts.

Now consider a smaller change: production replaces localeCompare with a canonical bytewise identifier comparator. The simple lowercase fixture results may stay the same, but the chapter's caveat about comparator semantics should change. This is a case where a model run can remain green while documentation becomes stale. The tests did not fail because the covered identifiers do not distinguish the comparators. A maintenance review needs a targeted fixture if the new comparator guarantee matters.

## Preserve independent answers

Separate review guides make the course useful for prediction exercises. When revising a chapter, update the matching answer section and keep exercise identifiers stable if the learning task remains substantially the same. If the task changes fundamentally, use a new identifier or clearly mark the revision. Reusing an identifier for an unrelated problem can confuse learner notes, review records, and automated coverage checks.

A useful maintenance audit has three parts. First, every exercise heading has a corresponding review heading. Second, every review answer agrees with the current question's inputs. Third, the worked examples and executable model use consistent assumptions. A mechanically matched ID does not prove the answer is correct; it only prevents a missing answer from being overlooked. Numerical and conceptual review remains necessary.

For instance, changing a floor from 0.55 to 0.60 in a question without updating the answer changes which rows survive. An ID coverage checker can pass while the lesson teaches the wrong result. The reviewer should recompute the trace from the stated inputs. This is why the answers preserve intermediate values rather than listing only final identifiers: those values make stale assumptions easier to spot.

## Keep verification commands proportional

The dependency-free model can be rerun after changes to its logic or fixtures. A prose-only correction to a source link does not require rebuilding the application or reinstalling dependencies. If a lesson begins making a new claim about production behavior, choose the relevant evidence layer rather than reflexively running every available suite. The goal is to resolve the new uncertainty with an appropriate check.

For example, changing a claim about generated SQL requires inspecting or testing the adapter construction. Changing a claim about actual database isolation requires an integration fixture. Editing the wording of a capstone rubric may need only content review and link/ID validation. This proportional approach respects both engineering time and the difference between check types. A large command log is not inherently stronger evidence than a small decisive test.

Record commands with their scope and outcome. The educational model's eleven named cases are not the application's tests. A historical verification document is not a fresh execution. A planned provider benchmark is not a measured result. These distinctions should survive handoffs so the next maintainer does not accidentally treat aspiration or old evidence as current proof.

## A final incident clinic

A future maintainer receives three reports. One learner says the page number differs from charStart's page. Another says top-up returned fewer items than requested. A third says a cited ID is valid but the explanation is false. Under the current code studied here, all three observations can occur without contradicting the described local contracts. Each still deserves investigation in its product context.

The first report calls for checking mainStart attribution and overlap. The second calls for separating requested, generated, accepted, and inserted counts. The third calls for separating membership from support. The maintainer should not dismiss the reports as expected and stop; the behavior may violate a desired product requirement. The correct response is to explain current behavior, identify the intended requirement, and propose the smallest testable change if they differ.

This is the final professional habit the course aims to teach. Source accuracy and product judgment are complementary. Accurate source reading prevents an imaginary bug report, while product judgment prevents a real user problem from being dismissed merely because the code behaves consistently with itself. A good learning pack prepares engineers to do both.

## Independent exercises

### BM-11A: maintenance impact map

Choose the hypothetical adjusted-score candidate-query change. List the chapters, review answers, model cases, and evidence statements that would need review. For each, say whether it should be updated, retained as a labeled historical comparison, or replaced. Explain why passing local-link checks would not settle the maintenance task.

### BM-11B: independent incident response

Choose one of the three incident-clinic reports and write a response for a maintainer. Include the current source rule, the evidence needed to confirm the observed case, the product decision still required, and a focused regression test if behavior changes. Avoid both unsupported alarm and dismissive "works as designed" language.

### BM-11C: final self-assessment

Pick a claim you initially believed before the course, such as all chunk budgets being hard limits or valid citations proving support. Explain the source evidence that changed your understanding. Then propose a new question you can now investigate independently and name the first boundary you would read. This answer is personal evidence of transfer, not a request for a memorized summary.

## Review guidance

Answers are in [the final maintenance review](reviews/04-maintenance-and-transfer.md). You finish this course when you can maintain a coherent set of source claims, examples, answers, and verification notes as the application evolves. The word count is a delivery constraint; the durable learning outcome is the ability to make a precise, testable claim and revise it when evidence changes.
