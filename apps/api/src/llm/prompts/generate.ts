export const DIFFICULTY_PHRASES: Record<number, string> = {
  1: "definitional: a junior engineer who has read about this once should get it",
  2: "applied: requires using the concept in a realistic scenario, mid-level",
  3: "judgment: requires weighing trade-offs or spotting subtle failure modes, senior-level",
};

export interface GenContext {
  name: string;
  description: string;
  midExpectation: string | null;
  seniorExpectation: string | null;
  difficulty: number;
  count: number;
  chunks: { id: string; content: string }[];
  recentStems: string[];
  language?: string;
  seq: number; // uniqueness hint threaded through prompts (mock determinism + dedup)
}

function contextBlock(c: GenContext, codeReading: boolean): string {
  let s = `Subtopic: ${c.name} — ${c.description}
Mid-level expectation: ${c.midExpectation ?? "n/a"}
Senior-level expectation: ${c.seniorExpectation ?? "n/a"}
Target difficulty: ${DIFFICULTY_PHRASES[c.difficulty]}
seq=${c.seq}
`;
  if (c.chunks.length > 0) {
    s += `Ground the questions in the reference material provided above and
record which chunk ids each question drew on.
`;
  }
  if (codeReading) {
    s += `Each stem must center on a fenced ${c.language ?? "TypeScript"} code block
of 5-25 lines; ask what it outputs, or which line has the bug. Code must be
self-contained and deterministic.
`;
  }
  s += `Avoid duplicating these existing questions: ${JSON.stringify(c.recentStems)}`;
  return s;
}

/**
 * v2: grounding material moves into the system prompt. The model follows it
 * much more closely there (fewer items that contradict the learner's own
 * notes), and it gives us a stable per-topic prefix for prompt caching.
 */
export function referenceMaterial(c: GenContext): string {
  if (c.chunks.length === 0) return "";
  return `

Reference material from the learner's library. It is authoritative: every
question, answer and explanation must agree with it.
${c.chunks.map((ch) => `<chunk id="${ch.id}">\n${ch.content}\n</chunk>`).join("\n")}`;
}

export const GEN_MCQ_VERSION = 2;

export function genMcqPrompt(c: GenContext, codeReading: boolean) {
  return {
    system: `You write multiple-choice questions for a software engineer studying
practical skills. Questions test understanding, not trivia. Distractors must
be plausible misconceptions a real engineer might hold — never joke options,
never "all of the above". Exactly 4 options. The correct answer position must
be random. Every option needs a rationale (why right / why tempting but wrong).${referenceMaterial(c)}`,
    user: `Write ${c.count} MCQs for this subtopic.
${contextBlock(c, codeReading)}

JSON: {"items": [{"stem": md, "options": [{"id":"a","text":..,"rationale":..},
x4], "correctOption": "a"|"b"|"c"|"d", "explanation": md,
"sourceChunkIds": string[]}]}`,
  };
}

export const GEN_RECALL_VERSION = 2;

export function genRecallPrompt(c: GenContext, codeReading: boolean) {
  return {
    system: `You write free-recall prompts (flashcard fronts) for a software
engineer. Each asks the learner to produce an explanation or decision from
memory. The model answer is what a strong mid-level engineer would say in
3-6 sentences. Key points are the 2-5 atomic facts/judgments an answer must
contain to count as correct.${referenceMaterial(c)}`,
    user: `Write ${c.count} recall prompts for this subtopic.
${contextBlock(c, codeReading)}

JSON: {"items": [{"stem": md, "modelAnswer": md, "keyPoints": string[],
"explanation": md, "sourceChunkIds": string[]}]}`,
  };
}

export const GEN_DESIGN_VERSION = 1;

export function genDesignPrompt(c: GenContext) {
  return {
    system: `You write system-design exercise prompts with grading rubrics, for a
software engineer preparing for mid/senior interviews. Scenarios are concrete
(named product, stated scale) and scoped to be answerable in 300-500 words.
The rubric has 4-6 criteria, each worth 0-2 points, covering: requirements
clarity, core design, data model, the subtopic's specific concern, failure
modes / trade-offs. referenceNotes outline what a 2-point answer per
criterion contains — grader-only, never shown to the learner.`,
    user: `Write ${c.count} design prompts exercising: ${c.name} — ${c.description}
Target difficulty: ${DIFFICULTY_PHRASES[c.difficulty]}
Senior expectation to probe at difficulty 3: ${c.seniorExpectation ?? "n/a"}
seq=${c.seq}
${c.chunks.length ? c.chunks.map((ch) => `<chunk id="${ch.id}">\n${ch.content}\n</chunk>`).join("\n") : ""}
Avoid duplicating: ${JSON.stringify(c.recentStems)}

JSON: {"items": [{"scenario": md, "rubric": [{"criterion": string,
"description": string, "maxPoints": 2}], "referenceNotes": md,
"sourceChunkIds": string[]}]}`,
  };
}

export const GEN_BEHAVIORAL_VERSION = 1;

export function genBehavioralPrompt(c: GenContext) {
  return {
    system: `You write behavioral-interview questions for a software engineer.
Each question must probe a specific signal (probesFor), phrased as a real
interviewer would. One question per item; mix past-behavior and hypothetical
follow-up styles; target the subtopic's specific story category.`,
    user: `Write ${c.count} behavioral questions for this subtopic.
${contextBlock(c, false)}

JSON: {"items": [{"question": string, "probesFor": string,
"sourceChunkIds": string[]}]}`,
  };
}

export const GEN_CODE_REVIEW_VERSION = 1;

export function genCodeReviewPrompt(c: GenContext) {
  return {
    system: `You write code-review exercises. Produce a realistic ${c.language ?? "TypeScript"} snippet of
20-60 lines with exactly 2-4 seeded issues spanning at least two categories
(correctness / design / maintainability); issues must be findable by reading
(no hidden runtime state). cleanAspects lists 2-3 defensible choices that
should NOT be flagged.`,
    user: `Write ${c.count} code-review exercises for this subtopic.
${contextBlock(c, false)}

JSON: {"items": [{"code": string, "language": string,
"seededIssues": [{"line": number, "category": "correctness"|"design"|"maintainability",
"description": string}], "cleanAspects": string[], "sourceChunkIds": string[]}]}`,
  };
}
