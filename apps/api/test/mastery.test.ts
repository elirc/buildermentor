import { describe, expect, it } from "vitest";
import {
  decayTriggered,
  masteryScore,
  nextTier,
  recognitionGatePassed,
  withinTierProgress,
  type MasterySnapshot,
} from "../src/scheduler/mastery.js";

const base: MasterySnapshot = {
  tier: "recognition",
  recallWindow: [],
  productionScores: [],
  hasProductionModality: true,
  recognitionLast10: [],
  matureRecallItemCount: 0,
  overdueFraction: 0,
  rollingReviewAccuracy: null,
};

describe("mastery gates (§9.2)", () => {
  it("unseen → recognition on first attempt", () => {
    expect(nextTier({ ...base, tier: "unseen" })).toBe("recognition");
  });

  it("recognition gate needs ≥6 attempts and ≥80% in last 10", () => {
    expect(recognitionGatePassed({ ...base, recognitionLast10: [1, 1, 1, 1, 1] })).toBe(false); // only 5
    expect(recognitionGatePassed({ ...base, recognitionLast10: [1, 1, 1, 1, 1, 0] })).toBe(true); // 5/6 = 83%
    expect(recognitionGatePassed({ ...base, recognitionLast10: [1, 1, 1, 1, 0, 0] })).toBe(false); // 66%
    expect(
      recognitionGatePassed({ ...base, recognitionLast10: [1, 1, 1, 1, 1, 1, 1, 1, 0, 0] }),
    ).toBe(true); // 80%
  });

  it("10 correct MCQs flips recognition → recall", () => {
    const snap = { ...base, recognitionLast10: Array(10).fill(1) };
    expect(nextTier(snap)).toBe("recall");
  });

  it("recall → production requires avg ≥0.75 over ≥5 with production modality", () => {
    expect(nextTier({ ...base, tier: "recall", recallWindow: [1, 1, 1, 0.5] })).toBe("recall");
    expect(nextTier({ ...base, tier: "recall", recallWindow: [1, 1, 1, 0.5, 0.5] })).toBe("production"); // 0.8
    expect(nextTier({ ...base, tier: "recall", recallWindow: [1, 0.5, 0.5, 0.5, 0.5] })).toBe("recall"); // 0.6
  });

  it("recall → proficient (no production modality) also needs 3 mature items", () => {
    const s = { ...base, tier: "recall" as const, hasProductionModality: false, recallWindow: [1, 1, 1, 1, 1] };
    expect(nextTier({ ...s, matureRecallItemCount: 2 })).toBe("recall");
    expect(nextTier({ ...s, matureRecallItemCount: 3 })).toBe("proficient");
  });

  it("production → proficient on last-3 avg ≥ 0.75", () => {
    expect(nextTier({ ...base, tier: "production", productionScores: [0, 1, 1, 1] })).toBe("proficient");
    expect(nextTier({ ...base, tier: "production", productionScores: [1, 0.5, 0.5] })).toBe("production");
  });

  it("proficient decays on overdue or accuracy collapse and recovers when cleared", () => {
    expect(decayTriggered({ ...base, overdueFraction: 0.6 })).toBe(true);
    expect(decayTriggered({ ...base, rollingReviewAccuracy: 0.5 })).toBe(true);
    expect(decayTriggered({ ...base, overdueFraction: 0.3, rollingReviewAccuracy: 0.9 })).toBe(false);
    expect(nextTier({ ...base, tier: "proficient", overdueFraction: 0.6 })).toBe("decaying");
    expect(nextTier({ ...base, tier: "decaying", overdueFraction: 0.1, rollingReviewAccuracy: 0.9 })).toBe("proficient");
  });
});

describe("mastery score (§9.4)", () => {
  it("interpolates between tier bases", () => {
    expect(masteryScore({ ...base, tier: "unseen" })).toBe(0);
    // recognition with 8/10 over >=6 attempts → progress 1 → score = next base 0.4
    expect(
      masteryScore({ ...base, recognitionLast10: [1, 1, 1, 1, 1, 1, 1, 1, 0, 0] }),
    ).toBeCloseTo(0.4, 5);
    // halfway recall window: avg 0.5 / 0.75 = 2/3 progress: 0.4 + (0.25)*2/3
    expect(
      masteryScore({ ...base, tier: "recall", recallWindow: [0.5, 0.5] }),
    ).toBeCloseTo(0.4 + 0.25 * (0.5 / 0.75), 5);
    // proficient, nothing overdue → 0.85 + 1*(1-0.85) = 1
    expect(masteryScore({ ...base, tier: "proficient", overdueFraction: 0 })).toBe(1);
  });

  it("withinTierProgress caps at 1", () => {
    expect(withinTierProgress({ ...base, recognitionLast10: Array(10).fill(1) })).toBe(1);
    expect(withinTierProgress({ ...base, tier: "recall", recallWindow: [1, 1, 1, 1, 1] })).toBe(1);
  });
});
