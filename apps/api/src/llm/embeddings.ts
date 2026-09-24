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

const BATCH = 128;

async function embedBatch(batch: string[]): Promise<number[][]> {
  if (env.EMBEDDING_PROVIDER === "mock") return mock.embed(batch);
  if (env.EMBEDDING_PROVIDER === "voyage") return voyageEmbed(batch);
  throw new Error(`embedding provider ${env.EMBEDDING_PROVIDER} not implemented`);
}

/**
 * Batch-embed texts in groups of 128 via the configured provider.
 * Batches are sent concurrently: a 400-page PDF (~2.3k chunks, 18 batches)
 * went from ~41s to ~9s in stepEmbed.
 */
export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const batches: string[][] = [];
  for (let i = 0; i < texts.length; i += BATCH) batches.push(texts.slice(i, i + BATCH));
  const out: number[][] = [];
  await Promise.all(
    batches.map(async (batch) => {
      const vecs = await embedBatch(batch);
      out.push(...vecs);
    }),
  );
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
