import { describe, expect, it } from "vitest";
import {
  firstReview,
  interval,
  retrievability,
  review,
  subsequentReview,
} from "../src/scheduler/fsrs.js";

describe("FSRS memory model (§9.1 worked examples)", () => {
  it("first review: Good gives S0=3.0, D0=3.5, interval 3", () => {
    const { state, intervalDays } = firstReview(1, false);
    expect(state.stability).toBe(3.0);
    expect(state.difficulty).toBe(3.5); // 5 + 1.5*(2-3)
    expect(state.reps).toBe(1);
    expect(state.lapses).toBe(0);
    expect(intervalDays).toBe(3);
  });

  it("first review: Hard gives S0=1.2, D0=5, interval 1", () => {
    const { state, intervalDays } = firstReview(0.5, false);
    expect(state.stability).toBe(1.2);
    expect(state.difficulty).toBe(5);
    expect(intervalDays).toBe(1);
  });

  it("first review: Again gives S0=0.5, D0=6.5, lapse recorded", () => {
    const { state, intervalDays } = firstReview(0, false);
    expect(state.stability).toBe(0.5);
    expect(state.difficulty).toBe(6.5);
    expect(state.lapses).toBe(1);
    expect(intervalDays).toBe(1); // round(0.5) clamped to >= 1
  });

  it("retrievability follows the power curve", () => {
    expect(retrievability(0, 3)).toBe(1);
    expect(retrievability(3, 3)).toBeCloseTo(1 / (1 + 3 / 27), 10); // 0.9
    expect(retrievability(9 * 3, 3)).toBeCloseTo(0.5, 10);
  });

  it("subsequent Good on-time review grows stability by the exact formula", () => {
    const prev = { stability: 3, difficulty: 3.5, reps: 1, lapses: 0 };
    const t = 3; // reviewed exactly on schedule
    const R = retrievability(t, 3);
    const expectedS =
      3 * (1 + Math.exp(0.9) * (11 - 3.5) * Math.pow(3, -0.2) * (Math.exp(2.2 * (1 - R)) - 1) * 1.0);
    const { state, intervalDays } = subsequentReview(prev, 1, t, false);
    expect(state.stability).toBeCloseTo(expectedS, 8);
    expect(state.difficulty).toBeCloseTo(2.7, 8); // 3.5 + 0.8*(2-3)
    expect(intervalDays).toBe(Math.min(180, Math.max(1, Math.round(expectedS))));
  });

  it("Hard applies the 0.85 multiplier inside the growth term", () => {
    const prev = { stability: 3, difficulty: 5, reps: 1, lapses: 0 };
    const R = retrievability(3, 3);
    const growth = Math.exp(0.9) * (11 - 5) * Math.pow(3, -0.2) * (Math.exp(2.2 * (1 - R)) - 1);
    const expectedS = 3 * (1 + growth * 0.85);
    const { state } = subsequentReview(prev, 0.5, 3, false);
    expect(state.stability).toBeCloseTo(expectedS, 8);
    expect(state.difficulty).toBe(5); // 5 + 0.8*(2-2)
  });

  it("lapse cuts stability to 30% with floor 0.5", () => {
    const prev = { stability: 10, difficulty: 5, reps: 3, lapses: 0 };
    const { state } = subsequentReview(prev, 0, 10, false);
    expect(state.stability).toBeCloseTo(3.0, 8);
    expect(state.lapses).toBe(1);
    expect(state.difficulty).toBeCloseTo(5.8, 8);
  });

  it("confident-wrong lapse cuts stability to 15%", () => {
    const prev = { stability: 10, difficulty: 5, reps: 3, lapses: 0 };
    const { state } = subsequentReview(prev, 0, 10, true);
    expect(state.stability).toBeCloseTo(1.5, 8);
  });

  it("lapse floor is 0.5", () => {
    const prev = { stability: 1, difficulty: 5, reps: 2, lapses: 0 };
    const { state } = subsequentReview(prev, 0, 1, true);
    expect(state.stability).toBe(0.5);
  });

  it("interval clamps to [1, 180]", () => {
    expect(interval(0.2)).toBe(1);
    expect(interval(500)).toBe(180);
    expect(interval(42.4)).toBe(42);
  });

  it("scripted sequence: Good → Good → Again → Good produces exact dues", () => {
    let out = review(null, 1, 0, "unsure");
    expect(out.intervalDays).toBe(3);
    out = review(out.state, 1, 3, "unsure");
    const s2 = out.state.stability;
    out = review(out.state, 0, out.intervalDays, "confident"); // confident-wrong
    expect(out.state.stability).toBeCloseTo(Math.max(0.5, s2 * 0.15), 8);
    expect(out.intervalDays).toBe(Math.max(1, Math.round(out.state.stability)));
    const s3 = out.state.stability;
    out = review(out.state, 1, 1, "unsure");
    expect(out.state.stability).toBeGreaterThan(s3);
  });
});
