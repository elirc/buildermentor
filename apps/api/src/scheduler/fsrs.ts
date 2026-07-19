// Simplified FSRS variant per spec §9.1. Pure functions; no I/O.

export type Rating = 1 | 2 | 3; // Again | Hard | Good (grade 0 | 0.5 | 1)

export interface MemoryState {
  stability: number; // S, days
  difficulty: number; // D, 1..10
  reps: number;
  lapses: number;
}

export function ratingFromGrade(grade: number): Rating {
  if (grade >= 1) return 3;
  if (grade >= 0.5) return 2;
  return 1;
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Retrievability after t days at stability S. */
export function retrievability(tDays: number, stability: number): number {
  return Math.pow(1 + tDays / (9 * stability), -1);
}

export interface ReviewOutcome {
  state: MemoryState;
  intervalDays: number;
}

export function firstReview(grade: number, confidentWrong: boolean): ReviewOutcome {
  const rating = ratingFromGrade(grade);
  const s0 = [0.5, 1.2, 3.0][rating - 1]!;
  const d0 = clamp(5 + 1.5 * (2 - rating), 1, 10);
  const state: MemoryState = {
    stability: confidentWrong && rating === 1 ? s0 : s0,
    difficulty: d0,
    reps: 1,
    lapses: rating === 1 ? 1 : 0,
  };
  return { state, intervalDays: interval(state.stability) };
}

export function subsequentReview(
  prev: MemoryState,
  grade: number,
  elapsedDays: number,
  confidentWrong: boolean,
): ReviewOutcome {
  const rating = ratingFromGrade(grade);
  const R = retrievability(elapsedDays, prev.stability);
  let S = prev.stability;
  let lapses = prev.lapses;

  if (rating === 1) {
    S = Math.max(0.5, prev.stability * (confidentWrong ? 0.15 : 0.3));
    lapses += 1;
  } else {
    const hardPenalty = rating === 2 ? 0.85 : 1.0;
    S =
      prev.stability *
      (1 +
        Math.exp(0.9) *
          (11 - prev.difficulty) *
          Math.pow(prev.stability, -0.2) *
          (Math.exp(2.2 * (1 - R)) - 1) *
          hardPenalty);
  }

  const D = clamp(prev.difficulty + 0.8 * (2 - rating), 1, 10);
  const state: MemoryState = { stability: S, difficulty: D, reps: prev.reps + 1, lapses };
  return { state, intervalDays: interval(S) };
}

/** Target retention 0.90 ⇒ interval ≈ S, clamped to [1, 180] days. */
export function interval(stability: number): number {
  return clamp(Math.round(stability), 1, 180);
}

export function review(
  prev: MemoryState | null,
  grade: number,
  elapsedDays: number,
  confidence: string | null | undefined,
): ReviewOutcome {
  const confidentWrong = confidence === "confident" && grade === 0;
  if (!prev || prev.reps === 0) return firstReview(grade, confidentWrong);
  return subsequentReview(prev, grade, elapsedDays, confidentWrong);
}
