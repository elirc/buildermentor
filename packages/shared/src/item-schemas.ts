import { z } from "zod";

// ---------- item payloads (items.payload) ----------

export const OptionId = z.enum(["a", "b", "c", "d"]);
export type OptionId = z.infer<typeof OptionId>;

export const McqPayload = z.object({
  stem: z.string().min(1),
  options: z
    .array(
      z.object({
        id: OptionId,
        text: z.string().min(1),
        rationale: z.string(),
      }),
    )
    .length(4),
  correctOption: OptionId,
  explanation: z.string(),
});
export type McqPayload = z.infer<typeof McqPayload>;

export const RecallPayload = z.object({
  stem: z.string().min(1),
  modelAnswer: z.string().min(1),
  keyPoints: z.array(z.string().min(1)).min(2).max(5),
  explanation: z.string(),
});
export type RecallPayload = z.infer<typeof RecallPayload>;

export const DesignPayload = z.object({
  scenario: z.string().min(1),
  rubric: z
    .array(
      z.object({
        criterion: z.string().min(1),
        description: z.string(),
        maxPoints: z.literal(2),
      }),
    )
    .min(4)
    .max(6),
  referenceNotes: z.string(),
});
export type DesignPayload = z.infer<typeof DesignPayload>;

export const BehavioralPayload = z.object({
  question: z.string().min(1),
  probesFor: z.string(),
});
export type BehavioralPayload = z.infer<typeof BehavioralPayload>;

export const CodeReviewPayload = z.object({
  code: z.string().min(1),
  language: z.string().min(1),
  seededIssues: z
    .array(
      z.object({
        line: z.number().int(),
        category: z.enum(["correctness", "design", "maintainability"]),
        description: z.string().min(1),
      }),
    )
    .min(2)
    .max(4),
  cleanAspects: z.array(z.string()),
});
export type CodeReviewPayload = z.infer<typeof CodeReviewPayload>;

export const Modality = z.enum([
  "mcq",
  "recall",
  "code_reading_mcq",
  "code_reading_recall",
  "system_design",
  "behavioral",
  "code_review",
]);
export type Modality = z.infer<typeof Modality>;

export const Tier = z.enum(["recognition", "recall", "production"]);
export type Tier = z.infer<typeof Tier>;

export const MasteryTier = z.enum([
  "unseen",
  "recognition",
  "recall",
  "production",
  "proficient",
  "decaying",
]);
export type MasteryTier = z.infer<typeof MasteryTier>;

export function payloadSchemaFor(modality: Modality) {
  switch (modality) {
    case "mcq":
    case "code_reading_mcq":
      return McqPayload;
    case "recall":
    case "code_reading_recall":
      return RecallPayload;
    case "system_design":
      return DesignPayload;
    case "behavioral":
      return BehavioralPayload;
    case "code_review":
      return CodeReviewPayload;
  }
}

export function tierForModality(modality: Modality): Tier {
  switch (modality) {
    case "mcq":
    case "code_reading_mcq":
      return "recognition";
    case "recall":
    case "code_reading_recall":
      return "recall";
    case "system_design":
    case "behavioral":
    case "code_review":
      return "production";
  }
}

// ---------- attempt responses (attempts.response) ----------

export const McqResponse = z.object({ chosen: OptionId });
export type McqResponse = z.infer<typeof McqResponse>;

export const TextResponse = z.object({ text: z.string() });
export type TextResponse = z.infer<typeof TextResponse>;

export function responseSchemaFor(modality: Modality) {
  switch (modality) {
    case "mcq":
    case "code_reading_mcq":
      return McqResponse;
    default:
      return TextResponse;
  }
}

// ---------- attempt feedback shapes ----------

export const RecallFeedback = z.object({
  llmGrade: z.union([z.literal(0), z.literal(0.5), z.literal(1)]).nullable(),
  note: z.string(),
  disagreed: z.boolean(),
  coveredKeyPoints: z.array(z.number()).optional(),
});
export type RecallFeedback = z.infer<typeof RecallFeedback>;

export const RubricFeedback = z.object({
  perCriterion: z.array(
    z.object({
      criterion: z.string(),
      points: z.number(),
      note: z.string(),
    }),
  ),
  strongest: z.string(),
  improvement: z.string(),
  totalPoints: z.number(),
  maxPoints: z.number(),
  // behavioral extras
  redFlags: z.array(z.string()).optional(),
  scopeRead: z.enum(["junior", "mid", "senior"]).optional(),
});
export type RubricFeedback = z.infer<typeof RubricFeedback>;

export const CodeReviewFeedback = z.object({
  found: z.array(
    z.object({ line: z.number(), description: z.string(), quote: z.string() }),
  ),
  missed: z.array(z.object({ line: z.number(), description: z.string() })),
  falsePositives: z.array(z.string()),
  tonePoints: z.number(),
  toneNote: z.string(),
  totalPoints: z.number(),
  maxPoints: z.number(),
});
export type CodeReviewFeedback = z.infer<typeof CodeReviewFeedback>;

export const Confidence = z.enum(["guess", "unsure", "confident"]);
export type Confidence = z.infer<typeof Confidence>;

export const SelfGrade = z.enum(["forgot", "partial", "got_it"]);
export type SelfGrade = z.infer<typeof SelfGrade>;

export const Grade = z.union([z.literal(0), z.literal(0.5), z.literal(1)]);
export type Grade = z.infer<typeof Grade>;
