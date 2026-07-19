import Anthropic from "@anthropic-ai/sdk";
import { env } from "../../env.js";
import type { LlmCompleteRequest, LlmCompleteResult, LlmProvider } from "../types.js";

export class AnthropicProvider implements LlmProvider {
  private client: Anthropic;

  constructor() {
    this.client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  }

  async complete(req: LlmCompleteRequest): Promise<LlmCompleteResult> {
    const model = req.tier === "fast" ? env.LLM_FAST_MODEL : env.LLM_STRONG_MODEL;
    const system = req.jsonSchema
      ? `${req.system}\n\nRespond with ONLY a JSON object matching the required shape. No markdown fences, no prose.`
      : req.system;
    const resp = await this.client.messages.create({
      model,
      max_tokens: req.maxTokens,
      temperature: req.temperature,
      system,
      messages: req.messages,
    });
    const text = resp.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    return {
      text,
      usage: { in: resp.usage.input_tokens, out: resp.usage.output_tokens },
      model,
    };
  }

  async embed(texts: string[]): Promise<number[][]> {
    // Anthropic has no embeddings API; embedding goes through the embedding provider.
    throw new Error("Use the embedding provider for embeddings");
  }
}
