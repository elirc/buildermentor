import { z } from "zod";
import {
  DesignPayload,
  BehavioralPayload,
  CodeReviewPayload,
  RecallPayload,
  type RubricFeedback,
  type CodeReviewFeedback,
} from "@shipshape/shared";
import { callLlm } from "../llm/callLlm.js";
import {
  gradeRecallPrompt, GRADE_RECALL_VERSION,
  gradeDesignPrompt, GRADE_DESIGN_VERSION,
  gradeBehavioralPrompt, GRADE_BEHAVIORAL_VERSION,
  gradeCodeReviewPrompt, GRADE_CODE_REVIEW_VERSION,
} from "../llm/prompts/grade.js";

const RecallGradeResult = z.object({
  grade: z.union([z.literal(0), z.literal(0.5), z.literal(1)]),
  coveredKeyPoints: z.array(z.number()).default([]),
  note: z.string().default(""),
});

const DesignGradeResult = z.object({
  perCriterion: z.array(
    z.object({ criterion: z.string(), points: z.number().min(0).max(2), note: z.string() }),
  ),
  strongest: z.string(),
  improvement: z.string(),
});

const BehavioralGradeResult = DesignGradeResult.extend({
  redFlags: z.array(z.string()).default([]),
  scopeRead: z.enum(["junior", "mid", "senior"]),
});

const CodeReviewGradeResult = z.object({
  found: z.array(z.object({ line: z.number(), description: z.string(), quote: z.string().default("") })),
  missed: z.array(z.object({ line: z.number(), description: z.string() })),
  falsePositives: z.array(z.string()).default([]),
  tonePoints: z.number().min(0).max(2),
  toneNote: z.string().default(""),
  totalPoints: z.number(),
  maxPoints: z.number(),
});

/** §4.4.3: score/maxScore bucketed to 0 | 0.5 | 1. */
export function bucketScore(score: number, maxScore: number): 0 | 0.5 | 1 {
  const frac = maxScore > 0 ? score / maxScore : 0;
  if (frac > 0.75) return 1;
  if (frac >= 0.4) return 0.5;
  return 0;
}

export async function gradeRecallAnswer(args: {
  userId: string;
  payload: unknown;
  responseText: string;
}): Promise<{ llmGrade: 0 | 0.5 | 1; note: string; coveredKeyPoints: number[]; callId: string }> {
  const p = RecallPayload.parse(args.payload);
  const prompt = gradeRecallPrompt({
    stem: p.stem,
    keyPoints: p.keyPoints,
    modelAnswer: p.modelAnswer,
    responseText: args.responseText,
  });
  const { data, callId } = await callLlm({
    purpose: "grade_recall",
    userId: args.userId,
    promptVersion: GRADE_RECALL_VERSION,
    system: prompt.system,
    user: prompt.user,
    schema: RecallGradeResult,
    inputSummary: { kind: "recall", answerLen: args.responseText.length },
    maxTokens: 400,
    temperature: 0,
  });
  return { llmGrade: data.grade, note: data.note, coveredKeyPoints: data.coveredKeyPoints, callId };
}

export async function gradeDesignAnswer(args: {
  userId: string;
  payload: unknown;
  responseText: string;
}): Promise<{ grade: 0 | 0.5 | 1; feedback: RubricFeedback; callId: string }> {
  const p = DesignPayload.parse(args.payload);
  const prompt = gradeDesignPrompt({
    scenario: p.scenario,
    rubricJson: JSON.stringify(p.rubric),
    referenceNotes: p.referenceNotes,
    responseText: args.responseText,
  });
  const { data, callId } = await callLlm({
    purpose: "grade_design",
    userId: args.userId,
    promptVersion: GRADE_DESIGN_VERSION,
    system: prompt.system,
    user: prompt.user,
    schema: DesignGradeResult,
    inputSummary: { kind: "design", answerLen: args.responseText.length },
    maxTokens: 1500,
    temperature: 0,
  });
  const totalPoints = data.perCriterion.reduce((s, c) => s + c.points, 0);
  const maxPoints = p.rubric.length * 2;
  return {
    grade: bucketScore(totalPoints, maxPoints),
    feedback: { ...data, totalPoints, maxPoints },
    callId,
  };
}

export async function gradeBehavioralAnswer(args: {
  userId: string;
  payload: unknown;
  responseText: string;
  targetLevel: string;
}): Promise<{ grade: 0 | 0.5 | 1; feedback: RubricFeedback; callId: string }> {
  const p = BehavioralPayload.parse(args.payload);
  const prompt = gradeBehavioralPrompt({
    question: p.question,
    probesFor: p.probesFor,
    responseText: args.responseText,
    targetLevel: args.targetLevel,
  });
  const { data, callId } = await callLlm({
    purpose: "grade_behavioral",
    userId: args.userId,
    promptVersion: GRADE_BEHAVIORAL_VERSION,
    system: prompt.system,
    user: prompt.user,
    schema: BehavioralGradeResult,
    inputSummary: { kind: "behavioral", answerLen: args.responseText.length },
    maxTokens: 1200,
    temperature: 0,
  });
  const totalPoints = data.perCriterion.reduce((s, c) => s + c.points, 0);
  const maxPoints = 10; // STAR-I: 5 criteria x 2
  return {
    grade: bucketScore(totalPoints, maxPoints),
    feedback: { ...data, totalPoints, maxPoints },
    callId,
  };
}

export async function gradeCodeReviewAnswer(args: {
  userId: string;
  payload: unknown;
  responseText: string;
}): Promise<{ grade: 0 | 0.5 | 1; feedback: CodeReviewFeedback; callId: string }> {
  const p = CodeReviewPayload.parse(args.payload);
  const prompt = gradeCodeReviewPrompt({
    code: p.code,
    seededIssuesJson: JSON.stringify(p.seededIssues),
    cleanAspectsJson: JSON.stringify(p.cleanAspects),
    responseText: args.responseText,
  });
  const { data, callId } = await callLlm({
    purpose: "grade_code_review",
    userId: args.userId,
    promptVersion: GRADE_CODE_REVIEW_VERSION,
    system: prompt.system,
    user: prompt.user,
    schema: CodeReviewGradeResult,
    inputSummary: { kind: "code_review", answerLen: args.responseText.length },
    maxTokens: 1500,
    temperature: 0,
  });
  // recompute totals server-side per the scoring rule (floor 0)
  const totalPoints = Math.max(0, data.found.length * 2 + data.tonePoints - data.falsePositives.length);
  const maxPoints = p.seededIssues.length * 2 + 2;
  return {
    grade: bucketScore(totalPoints, maxPoints),
    feedback: { ...data, totalPoints, maxPoints },
    callId,
  };
}
