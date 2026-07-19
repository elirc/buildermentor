import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { MasteryTier, GateProgress } from "@shipshape/shared";
import { db } from "../db/client.js";
import { attempts, itemMemory, items, masteryStates, topics } from "../db/schema.js";
import {
  gateDetail,
  masteryScore,
  nextTier,
  type MasterySnapshot,
} from "../scheduler/mastery.js";

export async function loadSnapshot(userId: string, topicId: string): Promise<MasterySnapshot> {
  const [topic] = await db.select().from(topics).where(eq(topics.id, topicId));
  let [state] = await db
    .select()
    .from(masteryStates)
    .where(and(eq(masteryStates.userId, userId), eq(masteryStates.topicId, topicId)));

  const recogRows = await db
    .select({ grade: attempts.grade })
    .from(attempts)
    .innerJoin(items, eq(attempts.itemId, items.id))
    .where(
      and(eq(attempts.userId, userId), eq(items.topicId, topicId), eq(items.tier, "recognition")),
    )
    .orderBy(desc(attempts.createdAt))
    .limit(10);

  const [mature] = (
    await db.execute(sql`
      select count(*)::int as c
      from item_memory m join items i on i.id = m.item_id
      where m.user_id = ${userId} and i.topic_id = ${topicId}
        and i.tier = 'recall' and m.stability >= 21
    `)
  ).rows as { c: number }[];

  const [overdue] = (
    await db.execute(sql`
      select count(*) filter (where m.due_at < now() - interval '14 days')::int as overdue,
             count(*)::int as total
      from item_memory m join items i on i.id = m.item_id
      where m.user_id = ${userId} and i.topic_id = ${topicId}
    `)
  ).rows as { overdue: number; total: number }[];

  const recentAll = await db
    .select({ grade: attempts.grade })
    .from(attempts)
    .innerJoin(items, eq(attempts.itemId, items.id))
    .where(and(eq(attempts.userId, userId), eq(items.topicId, topicId)))
    .orderBy(desc(attempts.createdAt))
    .limit(10);

  return {
    tier: (state?.tier ?? "unseen") as MasteryTier,
    recallWindow: (state?.recallWindow as number[]) ?? [],
    productionScores: (state?.productionScores as number[]) ?? [],
    hasProductionModality: !!topic?.productionModality,
    recognitionLast10: recogRows.map((r) => (r.grade >= 1 ? 1 : 0)).reverse(),
    matureRecallItemCount: mature?.c ?? 0,
    overdueFraction: overdue && overdue.total > 0 ? overdue.overdue / overdue.total : 0,
    rollingReviewAccuracy: recentAll.length >= 5
      ? recentAll.reduce((s, r) => s + r.grade, 0) / recentAll.length
      : null,
  };
}

/**
 * Update mastery after a graded attempt. Returns gate progress incl. whether
 * a tier advance happened.
 */
export async function updateMastery(
  userId: string,
  topicId: string,
  itemTier: "recognition" | "recall" | "production",
  grade: number,
): Promise<GateProgress> {
  const snap = await loadSnapshot(userId, topicId);

  if (itemTier === "recall") {
    snap.recallWindow = [...snap.recallWindow, grade].slice(-10);
  } else if (itemTier === "production") {
    snap.productionScores = [...snap.productionScores, grade].slice(-5);
  }

  const before = snap.tier;
  let after = nextTier(snap);
  // unseen advances on first attempt, then check further gates immediately
  if (before === "unseen" && after === "recognition") {
    snap.tier = "recognition";
    after = nextTier(snap);
  }
  snap.tier = after;
  const score = masteryScore(snap);

  const [topic] = await db.select().from(topics).where(eq(topics.id, topicId));
  const streakRow = await db
    .select()
    .from(masteryStates)
    .where(and(eq(masteryStates.userId, userId), eq(masteryStates.topicId, topicId)));
  const prevStreak = streakRow[0]?.recognitionCorrectStreak ?? 0;
  const newStreak = itemTier === "recognition" ? (grade >= 1 ? prevStreak + 1 : 0) : prevStreak;
  const prevRecallCount = streakRow[0]?.recallCorrectCount ?? 0;

  await db
    .insert(masteryStates)
    .values({
      userId,
      topicId,
      tier: after,
      masteryScore: score,
      recognitionCorrectStreak: newStreak,
      recallCorrectCount: itemTier === "recall" && grade >= 1 ? prevRecallCount + 1 : prevRecallCount,
      recallWindow: snap.recallWindow,
      productionScores: snap.productionScores,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [masteryStates.userId, masteryStates.topicId],
      set: {
        tier: after,
        masteryScore: score,
        recognitionCorrectStreak: newStreak,
        recallCorrectCount:
          itemTier === "recall" && grade >= 1 ? prevRecallCount + 1 : prevRecallCount,
        recallWindow: snap.recallWindow,
        productionScores: snap.productionScores,
        updatedAt: new Date(),
      },
    });

  const detail = gateDetail(snap);
  return {
    topicId,
    topicName: topic?.name ?? topicId,
    currentTier: after,
    nextTier: detail.nextTier,
    progress: detail.progress,
    detail: detail.detail,
    advanced: after !== before && before !== "unseen",
  };
}

/** Decay sweep (§9.2): flip proficient↔decaying based on overdue/accuracy. */
export async function decaySweep(): Promise<number> {
  const rows = await db
    .select()
    .from(masteryStates)
    .where(inArray(masteryStates.tier, ["proficient", "decaying"]));
  let flipped = 0;
  for (const row of rows) {
    const snap = await loadSnapshot(row.userId, row.topicId);
    const after = nextTier(snap);
    if (after !== row.tier) {
      await db
        .update(masteryStates)
        .set({ tier: after, masteryScore: masteryScore({ ...snap, tier: after }), updatedAt: new Date() })
        .where(and(eq(masteryStates.userId, row.userId), eq(masteryStates.topicId, row.topicId)));
      flipped++;
    }
  }
  return flipped;
}
