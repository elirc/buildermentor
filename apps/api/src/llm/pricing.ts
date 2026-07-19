// $/Mtok in/out per model. Editable without code changes elsewhere.
const PRICE_TABLE: Record<string, { in: number; out: number }> = {
  "claude-3-5-haiku-latest": { in: 0.8, out: 4 },
  "claude-haiku-4-5-20251001": { in: 1, out: 5 },
  "claude-sonnet-4-20250514": { in: 3, out: 15 },
  "claude-sonnet-5": { in: 3, out: 15 },
  "gpt-4o-mini": { in: 0.15, out: 0.6 },
  "voyage-3-lite": { in: 0.02, out: 0 },
  "text-embedding-3-small": { in: 0.02, out: 0 },
  mock: { in: 0, out: 0 },
};

export function costUsd(model: string, inTok: number, outTok: number): number {
  const p = PRICE_TABLE[model] ?? { in: 3, out: 15 }; // conservative default
  return (inTok * p.in + outTok * p.out) / 1_000_000;
}
