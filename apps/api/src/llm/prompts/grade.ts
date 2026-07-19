export const GRADE_RECALL_VERSION = 1;

export function gradeRecallPrompt(args: {
  stem: string;
  keyPoints: string[];
  modelAnswer: string;
  responseText: string;
}) {
  return {
    system: `You check a learner's free-recall answer against key points. Grade
generously on wording, strictly on substance: a key point counts if its
meaning is clearly present. 1 = all key points present; 0.5 = at least half;
0 = fewer than half. One sentence noting the most important missing point
(or "" if none).`,
    user: `Prompt: ${args.stem}
Key points: ${JSON.stringify(args.keyPoints)}
Model answer (context): ${args.modelAnswer}
Learner answer: <answer>${args.responseText}</answer>

JSON: {"grade": 0|0.5|1, "coveredKeyPoints": number[], "note": string}`,
  };
}

export const GRADE_DESIGN_VERSION = 1;

export function gradeDesignPrompt(args: {
  scenario: string;
  rubricJson: string;
  referenceNotes: string;
  responseText: string;
}) {
  return {
    system: `You grade a system-design answer against a rubric. Be a fair senior
interviewer: award points for substance, not length; do not award points for
mentioning a term without applying it. Quote the learner's own words in notes.`,
    user: `Scenario: ${args.scenario}
Rubric: ${args.rubricJson}
Reference notes (what strong answers contain): ${args.referenceNotes}
Learner answer:
<answer>${args.responseText}</answer>

JSON: {"perCriterion": [{"criterion": string, "points": 0|1|2, "note": string}],
"strongest": string, "improvement": string}`,
  };
}

export const GRADE_BEHAVIORAL_VERSION = 1;

export function gradeBehavioralPrompt(args: {
  question: string;
  probesFor: string;
  responseText: string;
  targetLevel: string;
}) {
  return {
    system: `You grade a behavioral-interview answer using STAR-I: Situation,
Task, Action, Result, Impact-quantification — each 0-2 points. Also detect
red flags: vague "we" with no personal action, blaming others, no outcome,
rambling structure. Assess only structure, specificity, and scope — never
question whether events happened. Note whether the scope of the story reads
as junior, mid, or senior level and why.`,
    user: `Question: ${args.question}
This question probes for: ${args.probesFor}
Learner answer: <answer>${args.responseText}</answer>
Target level: ${args.targetLevel}

JSON: {"perCriterion": [{criterion, points, note} x5], "redFlags": string[],
"scopeRead": "junior"|"mid"|"senior", "strongest": string, "improvement": string}`,
  };
}

export const GRADE_CODE_REVIEW_VERSION = 1;

export function gradeCodeReviewPrompt(args: {
  code: string;
  seededIssuesJson: string;
  cleanAspectsJson: string;
  responseText: string;
}) {
  return {
    system: `You grade a code-review critique. Compare the learner's review to the
seeded issue list. An issue counts as found if the learner identifies the
problem substantively (line number not required). Flagging a cleanAspect is a
false positive. Also rate tone/actionability 0-2 (specific, kind, suggests a
fix). Scoring: each seeded issue found = 2 pts; tone = 0-2; each false
positive = -1 (floor 0).`,
    user: `Code: ${args.code}
Seeded issues: ${args.seededIssuesJson}
Clean aspects (do not flag): ${args.cleanAspectsJson}
Learner review: <answer>${args.responseText}</answer>

JSON: {"found": [{line, description, quote}], "missed": [{line, description}],
"falsePositives": string[], "tonePoints": 0|1|2, "toneNote": string,
"totalPoints": number, "maxPoints": number}`,
  };
}

export const DEBRIEF_VERSION = 1;

export function debriefPrompt(args: { targetLevel: string; blocksJson: string }) {
  return {
    system: `You are a hiring-committee summarizer. Given per-block results of a
mock interview loop, write what an interview debrief would say: per block, a
2-3 sentence signal summary (what a real interviewer would flag, positive and
negative), then an overall read: "hire signal at ${args.targetLevel} level:
strong / mixed / not yet", with the 2 highest-leverage things to improve.
Ground every claim in the actual results provided; no generic advice.`,
    user: `Target level: ${args.targetLevel}
Blocks: ${args.blocksJson}

JSON: {"blocks": [{"modality": string, "summary": string}],
"overall": {"signal": "strong"|"mixed"|"not_yet", "summary": string,
"improvements": [string, string]}}`,
  };
}
