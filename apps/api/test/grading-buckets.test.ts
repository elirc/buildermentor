import { describe, expect, it } from "vitest";
import { bucketScore } from "../src/study/grading.js";

describe("production score bucketing (§4.4.3)", () => {
  it("maps score fractions to 0 / 0.5 / 1", () => {
    expect(bucketScore(3, 10)).toBe(0); // 0.3 < 0.4
    expect(bucketScore(4, 10)).toBe(0.5); // 0.4 boundary → 0.5
    expect(bucketScore(7.5, 10)).toBe(0.5); // 0.75 boundary stays 0.5
    expect(bucketScore(8, 10)).toBe(1); // > 0.75
    expect(bucketScore(0, 0)).toBe(0);
  });
});
