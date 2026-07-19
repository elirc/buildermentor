import type { LlmCompleteRequest, LlmCompleteResult, LlmProvider } from "../types.js";

// Stub implementation — interface respected, wiring TODO per spec §7.1.
export class OpenAiProvider implements LlmProvider {
  async complete(_req: LlmCompleteRequest): Promise<LlmCompleteResult> {
    // TODO: implement via OpenAI chat.completions with response_format json_schema
    throw new Error("OpenAiProvider not implemented in v1; set LLM_PROVIDER=anthropic");
  }

  async embed(_texts: string[]): Promise<number[][]> {
    // TODO: implement via OpenAI embeddings API (text-embedding-3-small)
    throw new Error("OpenAiProvider embeddings not implemented in v1");
  }
}
