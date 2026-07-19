// Mastery state machine & score per spec §9.2–§9.4. Pure logic + small helpers.
import type { MasteryTier } from "@shipshape/shared";

export interface MasterySnapshot {
  tier: MasteryTier;
  recallWindow: number[]; // last 10 recall grades
  productionScores: number[]; // last 5 production grades
  hasProductionModality: boolean;
  // recognition rolling stats from attempts:
  recognitionLast10: number[]; // 1|0 correctness of last 10 MCQ attempts, newest last
  // for recall→proficient (no production modality):
  matureRecallItemCount: number; // recall items with interval >= 21d
  // decay inputs:
  overdueFraction: number; // fraction of attempted items overdue >= 14d
  rollingReviewAccuracy: number | null; // recent review accuracy, null if no reviews
}

export const TIER_BASE: Record<MasteryTier, number> = {
  unseen: 0,
  recognition: 0.15,
  recall: 0.4,
  production: 0.65,
  proficient: 0.85,
  decaying: 0.6,
};

const NEXT_TIER_BASE: Record<MasteryTier, number> = {
  unseen: 0.15,
  recognition: 0.4,
  recall: 0.65,
  production: 0.85,
  proficient: 1,
  decaying: 0.85,
};

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function recognitionGatePassed(s: MasterySnapshot): boolean {
  const n = s.recognitionLast10.length;
  return n >= 6 && avg(s.recognitionLast10) >= 0.8;
}

export function recallGatePassed(s: MasterySnapshot): boolean {
  return s.recallWindow.length >= 5 && avg(s.recallWindow) >= 0.75;
}

export function recallToProficientPassed(s: MasterySnapshot): boolean {
  return recallGatePassed(s) && s.matureRecallItemCount >= 3;
}

export function productionGatePassed(s: MasterySnapshot): boolean {
  const last3 = s.productionScores.slice(-3);
  return last3.length >= 3 && avg(last3) >= 0.75;
}

export function decayTriggered(s: MasterySnapshot): boolean {
  return (
    s.overdueFraction > 0.5 ||
    (s.rollingReviewAccuracy !== null && s.rollingReviewAccuracy < 0.6)
  );
}

/** Compute the next tier from the current snapshot (one attempt just happened). */
export function nextTier(s: MasterySnapshot): MasteryTier {
  switch (s.tier) {
    case "unseen":
      return "recognition";
    case "recognition":
      if (recognitionGatePassed(s)) return "recall";
      return "recognition";
    case "recall":
      if (s.hasProductionModality) {
        if (recallGatePassed(s)) return "production";
      } else if (recallToProficientPassed(s)) {
        return "proficient";
      }
      return "recall";
    case "production":
      if (productionGatePassed(s)) return "proficient";
      return "production";
    case "proficient":
      if (decayTriggered(s)) return "decaying";
      return "proficient";
    case "decaying":
      if (!decayTriggered(s)) return "proficient";
      return "decaying";
  }
}

/** Within-tier gate progress in [0,1], per §9.4. */
export function withinTierProgress(s: MasterySnapshot): number {
  const cap = (x: number) => Math.min(1, Math.max(0, x));
  switch (s.tier) {
    case "unseen":
      return 0;
    case "recognition": {
      const n = s.recognitionLast10.length;
      const acc = avg(s.recognitionLast10);
      return cap((acc / 0.8) * Math.min(1, n / 6));
    }
    case "recall":
      return cap(avg(s.recallWindow) / 0.75);
    case "production":
      return cap(avg(s.productionScores) / 0.75);
    case "proficient":
    case "decaying":
      return cap(1 - s.overdueFraction);
  }
}

export function masteryScore(s: MasterySnapshot): number {
  const base = TIER_BASE[s.tier];
  const next = NEXT_TIER_BASE[s.tier];
  return base + withinTierProgress(s) * (next - base);
}

/** Human-readable gate detail for UI toasts/progress bars. */
export function gateDetail(s: MasterySnapshot): { nextTier: MasteryTier | null; detail: string; progress: number } {
  switch (s.tier) {
    case "unseen":
      return { nextTier: "recognition", detail: "Attempt any item to begin", progress: 0 };
    case "recognition": {
      const n = s.recognitionLast10.length;
      const correct = s.recognitionLast10.filter((x) => x === 1).length;
      return {
        nextTier: "recall",
        detail: `${correct}/${Math.max(n, 6)} correct in last 10 MCQs (need 80% over ≥6)`,
        progress: withinTierProgress(s),
      };
    }
    case "recall": {
      const target = s.hasProductionModality ? "production" : "proficient";
      return {
        nextTier: target as MasteryTier,
        detail: `Recall avg ${(avg(s.recallWindow) * 100).toFixed(0)}% of 75% needed (${s.recallWindow.length}/5 attempts)`,
        progress: withinTierProgress(s),
      };
    }
    case "production":
      return {
        nextTier: "proficient",
        detail: `Last 3 production scores avg ${(avg(s.productionScores.slice(-3)) * 100).toFixed(0)}% (need 75%)`,
        progress: withinTierProgress(s),
      };
    case "proficient":
      return { nextTier: null, detail: "Keep reviews current to stay proficient", progress: 1 };
    case "decaying":
      return { nextTier: "proficient", detail: "Clear overdue reviews to recover", progress: withinTierProgress(s) };
  }
}
