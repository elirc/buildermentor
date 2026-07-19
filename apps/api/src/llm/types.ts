export type LlmTier = "fast" | "strong";

export interface LlmCompleteRequest {
  tier: LlmTier;
  system: string;
  messages: { role: "user" | "assistant"; content: string }[];
  jsonSchema?: object;
  maxTokens: number;
  temperature: number;
}

export interface LlmCompleteResult {
  text: string;
  json?: unknown;
  usage: { in: number; out: number };
  model: string;
}

export interface LlmProvider {
  complete(req: LlmCompleteRequest): Promise<LlmCompleteResult>;
  embed(texts: string[]): Promise<number[][]>;
}

export type LlmPurpose =
  | "topic_map"
  | "gen_mcq"
  | "gen_recall"
  | "gen_code_reading"
  | "gen_design"
  | "gen_behavioral"
  | "gen_code_review"
  | "grade_recall"
  | "grade_design"
  | "grade_behavioral"
  | "grade_code_review"
  | "debrief"
  | "propose_node";

export const TIER_FOR_PURPOSE: Record<LlmPurpose, LlmTier> = {
  topic_map: "fast",
  propose_node: "fast",
  gen_mcq: "fast",
  gen_recall: "fast",
  gen_code_reading: "fast",
  gen_design: "strong",
  gen_behavioral: "strong",
  gen_code_review: "strong",
  grade_recall: "fast",
  grade_design: "strong",
  grade_behavioral: "strong",
  grade_code_review: "strong",
  debrief: "strong",
};

export class BudgetExceededError extends Error {
  constructor() {
    super("Daily LLM budget exceeded");
  }
}

export class InvalidJsonError extends Error {
  constructor(public raw: string) {
    super("LLM returned JSON that failed schema validation twice");
  }
}
