import { describe, expect, it } from "vitest";
import { interleave } from "../src/study/composer.js";

const mk = (id: string, topicId: string, overdueDays = 0, modality = "mcq", tier = "recognition") => ({
  id,
  topicId,
  modality,
  tier,
  overdueDays,
});

describe("composer interleaving (§9.5.4)", () => {
  it("keeps the most-overdue item first", () => {
    const list = [mk("a", "t1", 1), mk("b", "t2", 9), mk("c", "t3", 4)];
    const out = interleave(list, 12);
    expect(out[0]!.id).toBe("b");
  });

  it("property: never 3 consecutive items from the same subtopic when avoidable", () => {
    for (let trial = 0; trial < 50; trial++) {
      const list = Array.from({ length: 12 }, (_, i) =>
        mk(`i${i}`, `t${(i * 7 + trial) % 4}`, Math.random() * 10),
      );
      const out = interleave(list, 12);
      expect(out).toHaveLength(12);
      for (let i = 2; i < out.length; i++) {
        const same =
          out[i]!.topicId === out[i - 1]!.topicId && out[i - 1]!.topicId === out[i - 2]!.topicId;
        // avoidable because 4 distinct topics exist
        expect(same).toBe(false);
      }
    }
  });

  it("degrades gracefully when only one topic exists", () => {
    const list = Array.from({ length: 5 }, (_, i) => mk(`i${i}`, "only"));
    const out = interleave(list, 5);
    expect(out).toHaveLength(5);
  });
});
