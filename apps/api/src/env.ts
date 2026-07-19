import { z } from "zod";
import path from "node:path";

const EnvSchema = z.object({
  DATABASE_URL: z
    .string()
    .default("postgres://shipshape:shipshape@localhost:5439/shipshape"),
  SESSION_SECRET: z.string().default("dev-secret-change-me-32-chars-min!"),
  PORT: z.coerce.number().default(3001),
  DATA_DIR: z.string().default("./data"),
  LLM_PROVIDER: z.enum(["anthropic", "openai", "mock"]).default("mock"),
  LLM_FAST_MODEL: z.string().default("claude-3-5-haiku-latest"),
  LLM_STRONG_MODEL: z.string().default("claude-sonnet-4-20250514"),
  ANTHROPIC_API_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  EMBEDDING_PROVIDER: z.enum(["voyage", "openai", "mock"]).default("mock"),
  EMBEDDING_MODEL: z.string().default("voyage-3-lite"),
  EMBEDDING_DIM: z.coerce.number().default(1024),
  VOYAGE_API_KEY: z.string().optional(),
});

export const env = EnvSchema.parse(process.env);

export const dataDir = path.resolve(env.DATA_DIR);
export const sourcesDir = path.join(dataDir, "sources");
export const llmLogDir = path.join(dataDir, "llm");
