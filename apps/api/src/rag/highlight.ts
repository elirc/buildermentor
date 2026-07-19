import { embedTexts, cosine } from "../llm/embeddings.js";

// Per-chunk sentence-embedding cache (in-memory, §8.5).
const cache = new Map<string, { sentences: { text: string; start: number; end: number }[]; vecs: number[][] }>();

export function splitSentences(text: string): { text: string; start: number; end: number }[] {
  const out: { text: string; start: number; end: number }[] = [];
  const re = /[^.!?\n]+[.!?]?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const t = m[0];
    if (t.trim().length > 15) out.push({ text: t, start: m.index, end: m.index + t.length });
  }
  return out;
}

/**
 * §8.5: find the 1-2 sentences of `chunkContent` most similar to `reference`.
 * Returns char ranges within the chunk. Never throws — falls back to [].
 */
export async function highlightRanges(
  chunkId: string,
  chunkContent: string,
  reference: string,
): Promise<[number, number][]> {
  try {
    let entry = cache.get(chunkId);
    if (!entry) {
      const sentences = splitSentences(chunkContent);
      if (sentences.length === 0) return [];
      const vecs = await embedTexts(sentences.map((s) => s.text));
      entry = { sentences, vecs };
      cache.set(chunkId, entry);
      if (cache.size > 500) {
        const first = cache.keys().next().value;
        if (first) cache.delete(first);
      }
    }
    const [refVec] = await embedTexts([reference]);
    if (!refVec) return [];
    const scored = entry.sentences.map((s, i) => ({ s, score: cosine(entry!.vecs[i]!, refVec) }));
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 2).map(({ s }) => [s.start, s.end] as [number, number]);
  } catch {
    return [];
  }
}
