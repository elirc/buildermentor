import { env } from "../env.js";
import { MockProvider } from "./providers/mock.js";

const mock = new MockProvider();

async function voyageEmbed(texts: string[]): Promise<number[][]> {
  const resp = await fetch("https://api.voyageai.com/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.VOYAGE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model: env.EMBEDDING_MODEL, input: texts }),
  });
  if (!resp.ok) throw new Error(`voyage embeddings failed: ${resp.status} ${await resp.text()}`);
  const data = (await resp.json()) as { data: { embedding: number[]; index: number }[] };
  return data.data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
}

/** Batch-embed texts in groups of 128 via the configured provider. */
export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 128) {
    const batch = texts.slice(i, i + 128);
    if (env.EMBEDDING_PROVIDER === "mock") out.push(...(await mock.embed(batch)));
    else if (env.EMBEDDING_PROVIDER === "voyage") out.push(...(await voyageEmbed(batch)));
    else throw new Error(`embedding provider ${env.EMBEDDING_PROVIDER} not implemented`);
  }
  return out;
}

export function embeddingModelName(): string {
  return env.EMBEDDING_PROVIDER === "mock" ? "mock" : env.EMBEDDING_MODEL;
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0,
    na = 0,
    nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}
