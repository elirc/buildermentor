import { z } from "zod";
import {
  Confidence,
  MasteryTier,
  Modality,
  SelfGrade,
  Tier,
} from "./item-schemas.js";

// ---------- auth ----------

export const UserSettings = z.object({
  targetLevel: z.enum(["mid", "senior"]).default("mid"),
  sessionSize: z.number().int().min(6).max(30).default(12),
  codeLanguages: z.array(z.string()).default(["TypeScript", "C#"]),
  dailyLlmBudgetUsd: z.number().min(0).default(3),
});
export type UserSettings = z.infer<typeof UserSettings>;

export const PublicUser = z.object({
  id: z.string(),
  email: z.string(),
  displayName: z.string(),
  isOwner: z.boolean(),
  settings: UserSettings,
});
export type PublicUser = z.infer<typeof PublicUser>;

export const RegisterRequest = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  displayName: z.string().min(1),
  inviteCode: z.string().optional(),
});
export const LoginRequest = z.object({
  email: z.string().email(),
  password: z.string(),
});

// ---------- sources ----------

export const SourceStatus = z.enum([
  "parsing",
  "chunking",
  "embedding",
  "mapping",
  "ready",
  "failed",
]);
export type SourceStatus = z.infer<typeof SourceStatus>;

export const SourceSummary = z.object({
  id: z.string(),
  title: z.string(),
  kind: z.enum(["pdf", "epub", "docx", "md", "txt", "url"]),
  originUrl: z.string().nullable(),
  status: SourceStatus,
  errorMessage: z.string().nullable(),
  chunkCount: z.number(),
  createdAt: z.string(),
});
export type SourceSummary = z.infer<typeof SourceSummary>;

export const NodeProposal = z.object({
  id: z.string(),
  sourceId: z.string(),
  proposedName: z.string(),
  proposedDesc: z.string(),
  parentTrack: z.string(),
  chunkCount: z.number(),
  status: z.enum(["pending", "accepted", "dismissed"]),
});
export type NodeProposal = z.infer<typeof NodeProposal>;

// ---------- taxonomy ----------

export const TaxonomyNodeWithMastery = z.object({
  id: z.string(),
  parentId: z.string().nullable(),
  name: z.string(),
  description: z.string(),
  level: z.enum(["track", "topic", "subtopic"]),
  midExpectation: z.string().nullable(),
  seniorExpectation: z.string().nullable(),
  productionModality: z
    .enum(["system_design", "behavioral", "code_review"])
    .nullable(),
  builtin: z.boolean(),
  mastery: z
    .object({
      tier: MasteryTier,
      masteryScore: z.number(),
      dueCount: z.number(),
      groundingChunkCount: z.number(),
      calibration: z.object({ confidentWrongRate: z.number() }),
    })
    .nullable(),
});
export type TaxonomyNodeWithMastery = z.infer<typeof TaxonomyNodeWithMastery>;

// ---------- study ----------

export const PresentableItem = z.object({
  id: z.string(),
  topicId: z.string(),
  topicName: z.string(),
  modality: Modality,
  tier: Tier,
  difficulty: z.number().int().min(1).max(3),
  // grader-only fields stripped server-side
  payload: z.record(z.unknown()),
});
export type PresentableItem = z.infer<typeof PresentableItem>;

export const Citation = z.object({
  sourceId: z.string(),
  sourceTitle: z.string(),
  chunkId: z.string(),
  headingPath: z.array(z.string()),
  pageNumber: z.number().nullable(),
  snippet: z.string(),
  highlightRanges: z.array(z.tuple([z.number(), z.number()])),
  charStart: z.number(),
  related: z.boolean().default(false), // true = "possibly related" fallback
});
export type Citation = z.infer<typeof Citation>;

export const GateProgress = z.object({
  topicId: z.string(),
  topicName: z.string(),
  currentTier: MasteryTier,
  nextTier: MasteryTier.nullable(),
  progress: z.number(), // 0..1
  detail: z.string(),
  advanced: z.boolean(),
});
export type GateProgress = z.infer<typeof GateProgress>;

export const AttemptResult = z.object({
  attemptId: z.string(),
  itemId: z.string(),
  grade: z.number().nullable(), // null while recall awaits self-grade
  pending: z.boolean().default(false),
  correctOption: z.string().optional(),
  chosenRationale: z.string().optional(),
  explanation: z.string().optional(),
  modelAnswer: z.string().optional(),
  keyPoints: z.array(z.string()).optional(),
  feedback: z.unknown().nullable(),
  citations: z.array(Citation),
  memory: z.object({ dueAt: z.string() }).nullable(),
  gateProgress: GateProgress.nullable(),
});
export type AttemptResult = z.infer<typeof AttemptResult>;

export const SubmitAttemptRequest = z.object({
  itemId: z.string(),
  response: z.record(z.unknown()),
  confidence: Confidence.optional(),
  elapsedMs: z.number().int().optional(),
});

export const SelfGradeRequest = z.object({ selfGrade: SelfGrade });

export const SessionSummary = z.object({
  sessionId: z.string(),
  totalItems: z.number(),
  attempted: z.number(),
  accuracy: z.number(),
  byTopic: z.array(
    z.object({
      topicId: z.string(),
      topicName: z.string(),
      attempted: z.number(),
      correct: z.number(),
    }),
  ),
  gates: z.array(GateProgress),
  confidentWrongCount: z.number(),
});
export type SessionSummary = z.infer<typeof SessionSummary>;

// ---------- simulator ----------

export const LoopBlock = z.object({
  modality: Modality,
  minutes: z.number().int().min(1),
  itemCount: z.number().int().min(1),
  difficulty: z.number().int().min(1).max(3),
  topicFilter: z.array(z.string()).nullable(),
});
export type LoopBlock = z.infer<typeof LoopBlock>;

export const LoopTemplate = z.object({
  id: z.string(),
  name: z.string(),
  blocks: z.array(LoopBlock),
  builtin: z.boolean(),
});
export type LoopTemplate = z.infer<typeof LoopTemplate>;

export const Debrief = z.object({
  blocks: z.array(z.object({ modality: z.string(), summary: z.string() })),
  overall: z.object({
    signal: z.enum(["strong", "mixed", "not_yet"]),
    summary: z.string(),
    improvements: z.array(z.string()),
  }),
  perBlockScores: z.array(
    z.object({
      modality: z.string(),
      score: z.number(),
      maxScore: z.number(),
    }),
  ),
});
export type Debrief = z.infer<typeof Debrief>;

// ---------- dashboard ----------

export const DashboardData = z.object({
  reviewLoad: z.object({
    dueToday: z.number(),
    forecast: z.array(z.object({ date: z.string(), count: z.number() })),
  }),
  calibration: z.array(
    z.object({
      trackId: z.string(),
      trackName: z.string(),
      confidentWrongRate: z.number(),
      attempts: z.number(),
    }),
  ),
  worstCalibrated: z.array(
    z.object({
      topicId: z.string(),
      topicName: z.string(),
      confidentWrongRate: z.number(),
    }),
  ),
  coverage: z.array(
    z.object({
      trackId: z.string(),
      trackName: z.string(),
      groundedSubtopics: z.number(),
      totalSubtopics: z.number(),
    }),
  ),
  readiness: z.array(
    z.object({
      modality: z.string(),
      trend: z.array(z.object({ date: z.string(), score: z.number() })),
    }),
  ),
  volume: z.array(z.object({ date: z.string(), attempts: z.number() })),
});
export type DashboardData = z.infer<typeof DashboardData>;

export const ApiError = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});
export type ApiError = z.infer<typeof ApiError>;
