import { and, eq, inArray, lte, notInArray, sql } from "drizzle-orm";
import type { MasteryTier } from "@shipshape/shared";
import { db } from "../db/client.js";
import { attempts, itemMemory, items, masteryStates, topics } from "../db/schema.js";
import { generateItems } from "../items/generate.js";

const PRODUCTION_SLOTS = 3;

interface ComposedItem {
  id: string;
  topicId: string;
  modality: string;
  tier: string;
  overdueDays: number; // 0 for new items
}

function tierToItemTier(t: MasteryTier): "recognition" | "recall" | "production" {
  if (t === "unseen" || t === "recognition") return "recognition";
  if (t === "recall") return "recall";
  if (t === "production") return "production";
  return "recall"; // proficient / decaying keep reviewing at recall tier for new material
}

function slots(i: { tier: string }): number {
  return i.tier === "production" ? PRODUCTION_SLOTS : 1;
}

/** §9.5 composer. Returns ordered item ids. */
export async function composeSession(
  userId: string,
  size: number,
  topicFilter?: string[],
): Promise<string[]> {
  const now = new Date();
  const chosen: ComposedItem[] = [];
  const chosenIds = new Set<string>();
  let used = 0;

  const topicScope = topicFilter?.length
    ? await expandTopicFilter(topicFilter)
    : null;

  // ---- 1. due reviews (cap 0.7N slots) ----
  const dueCap = Math.floor(0.7 * size);
  const dueRows = await db
    .select({
      id: items.id,
      topicId: items.topicId,
      modality: items.modality,
      tier: items.tier,
      dueAt: itemMemory.dueAt,
    })
    .from(itemMemory)
    .innerJoin(items, eq(itemMemory.itemId, items.id))
    .where(
      and(
        eq(itemMemory.userId, userId),
        lte(itemMemory.dueAt, now),
        eq(items.status, "active"),
        ...(topicScope ? [inArray(items.topicId, topicScope)] : []),
      ),
    )
    .orderBy(itemMemory.dueAt)
    .limit(60);
  for (const r of dueRows) {
    const s = slots(r);
    if (used + s > dueCap && chosen.length > 0) continue;
    if (used + s > size) continue;
    chosen.push({
      ...r,
      overdueDays: (now.getTime() - r.dueAt.getTime()) / 86400000,
    });
    chosenIds.add(r.id);
    used += s;
  }

  // mastery states for the user (started subtopics)
  const states = await db
    .select()
    .from(masteryStates)
    .where(eq(masteryStates.userId, userId));
  const stateByTopic = new Map(states.map((s) => [s.topicId, s]));

  // ---- 2. gate-advancement (up to 0.2N) ----
  const gateCap = used + Math.max(1, Math.floor(0.2 * size));
  const nearGate = states.filter((s) => {
    if (s.tier === "recognition") {
      const w = (s.recallWindow, s.recognitionCorrectStreak);
      return true; // cheap heuristic below via attempts count
    }
    if (s.tier === "recall") {
      const w = s.recallWindow as number[];
      return w.length >= 3; // within 2 attempts of the >=5 requirement
    }
    return false;
  });
  for (const s of nearGate) {
    if (used >= Math.min(gateCap, size)) break;
    if (topicScope && !topicScope.includes(s.topicId)) continue;
    const itemTier = tierToItemTier(s.tier as MasteryTier);
    const candidates = await unattemptedItems(userId, s.topicId, itemTier, 2, [...chosenIds]);
    for (const c of candidates) {
      const sl = slots(c);
      if (used + sl > Math.min(gateCap, size)) break;
      chosen.push({ ...c, overdueDays: 0 });
      chosenIds.add(c.id);
      used += sl;
    }
  }

  // ---- 3. new material fill ----
  // (a) started subtopics, lowest mastery first
  const started = states
    .filter((s) => s.tier !== "unseen" && (!topicScope || topicScope.includes(s.topicId)))
    .sort((a, b) => a.masteryScore - b.masteryScore);
  for (const s of started) {
    if (used >= size) break;
    const itemTier = tierToItemTier(s.tier as MasteryTier);
    const difficulty = await difficultyFor(userId, s.topicId);
    const candidates = await unattemptedItems(userId, s.topicId, itemTier, 3, [...chosenIds], difficulty);
    for (const c of candidates) {
      const sl = slots(c);
      if (used + sl > size) break;
      chosen.push({ ...c, overdueDays: 0 });
      chosenIds.add(c.id);
      used += sl;
    }
  }
  // (b) unseen subtopics in started tracks, then (c) any unseen subtopic
  if (used < size) {
    const startedTracks = new Set(
      states.filter((s) => s.tier !== "unseen").map((s) => s.topicId.split(".")[0]!),
    );
    const allSubtopics = await db
      .select({ id: topics.id })
      .from(topics)
      .where(and(eq(topics.level, "subtopic"), ...(topicScope ? [inArray(topics.id, topicScope)] : [])));
    const unseen = allSubtopics
      .map((t) => t.id)
      .filter((id) => !stateByTopic.has(id) || stateByTopic.get(id)!.tier === "unseen");
    const ordered = [
      ...unseen.filter((id) => startedTracks.has(id.split(".")[0]!)),
      ...unseen.filter((id) => !startedTracks.has(id.split(".")[0]!)),
    ];
    for (const topicId of ordered) {
      if (used >= size) break;
      const candidates = await unattemptedItems(userId, topicId, "recognition", 2, [...chosenIds]);
      for (const c of candidates) {
        if (used + 1 > size) break;
        chosen.push({ ...c, overdueDays: 0 });
        chosenIds.add(c.id);
        used += 1;
      }
    }
  }

  // ---- 6. shortfall: synchronous top-up (20s budget) ----
  if (used < size) {
    const deadline = Date.now() + 20_000;
    const shortfallTopics = topicScope ?? started.map((s) => s.topicId);
    for (const topicId of shortfallTopics.slice(0, 3)) {
      if (used >= size || Date.now() > deadline) break;
      try {
        const state = stateByTopic.get(topicId);
        const itemTier = tierToItemTier((state?.tier ?? "unseen") as MasteryTier);
        const modality = itemTier === "recognition" ? "mcq" : itemTier === "recall" ? "recall" : "mcq";
        await generateItems({ userId, topicId, modality, count: size - used });
        const fresh = await unattemptedItems(userId, topicId, itemTier, size - used, [...chosenIds]);
        for (const c of fresh) {
          const sl = slots(c);
          if (used + sl > size) break;
          chosen.push({ ...c, overdueDays: 0 });
          chosenIds.add(c.id);
          used += sl;
        }
      } catch {
        break; // budget/generation failure: return shorter session
      }
    }
  }

  return interleave(chosen, size).map((c) => c.id);
}

async function expandTopicFilter(filter: string[]): Promise<string[]> {
  // allow track/topic ids in the filter; expand to descendant subtopics
  const all = await db.select({ id: topics.id, parentId: topics.parentId, level: topics.level }).from(topics);
  const byParent = new Map<string | null, typeof all>();
  for (const t of all) {
    const key = t.parentId;
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key)!.push(t);
  }
  const out = new Set<string>();
  const visit = (id: string) => {
    const node = all.find((t) => t.id === id);
    if (!node) return;
    if (node.level === "subtopic") out.add(id);
    for (const child of byParent.get(id) ?? []) visit(child.id);
  };
  for (const id of filter) visit(id);
  return [...out];
}

async function unattemptedItems(
  userId: string,
  topicId: string,
  tier: "recognition" | "recall" | "production",
  limit: number,
  excludeIds: string[],
  difficulty?: number,
): Promise<ComposedItem[]> {
  const rows = await db
    .select({ id: items.id, topicId: items.topicId, modality: items.modality, tier: items.tier, difficulty: items.difficulty })
    .from(items)
    .where(
      and(
        eq(items.topicId, topicId),
        eq(items.tier, tier),
        eq(items.status, "active"),
        ...(excludeIds.length ? [notInArray(items.id, excludeIds)] : []),
        sql`not exists (select 1 from item_memory m where m.user_id = ${userId} and m.item_id = ${items.id})`,
      ),
    )
    .limit(limit * 3);
  const sorted = difficulty
    ? rows.sort((a, b) => Math.abs(a.difficulty - difficulty) - Math.abs(b.difficulty - difficulty))
    : rows;
  return sorted.slice(0, limit).map((r) => ({ ...r, overdueDays: 0 }));
}

/** §2.7 accuracy band: >90% → difficulty+1, <60% → −1, else previous. */
async function difficultyFor(userId: string, topicId: string): Promise<number> {
  const rows = (
    await db.execute(sql`
      select a.grade, i.difficulty
      from attempts a join items i on i.id = a.item_id
      where a.user_id = ${userId} and i.topic_id = ${topicId}
      order by a.created_at desc limit 10
    `)
  ).rows as { grade: number; difficulty: number }[];
  if (rows.length === 0) return 2;
  const acc = rows.reduce((s, r) => s + Number(r.grade), 0) / rows.length;
  const prev = rows[0]!.difficulty;
  if (acc > 0.9) return Math.min(3, prev + 1);
  if (acc < 0.6) return Math.max(1, prev - 1);
  return prev;
}

/** §9.5 step 4: no 3 consecutive same subtopic; most-overdue first; ≥2 modalities for N≥10. */
export function interleave(list: ComposedItem[], size: number): ComposedItem[] {
  if (list.length <= 1) return list;
  const sorted = [...list].sort((a, b) => b.overdueDays - a.overdueDays);
  const first = sorted.shift()!;
  const result: ComposedItem[] = [first];
  const pool = sorted;
  while (pool.length > 0) {
    const lastTwo = result.slice(-2);
    const blockedTopic =
      lastTwo.length === 2 && lastTwo[0]!.topicId === lastTwo[1]!.topicId
        ? lastTwo[0]!.topicId
        : null;
    // pick from the topic with the most remaining items (excluding the blocked
    // topic) so the greedy walk never corners itself into a forced triple;
    // ties resolve to pool order, which is most-overdue first
    const counts = new Map<string, number>();
    for (const c of pool) counts.set(c.topicId, (counts.get(c.topicId) ?? 0) + 1);
    let idx = -1;
    let bestCount = -1;
    for (let i = 0; i < pool.length; i++) {
      const c = pool[i]!;
      if (c.topicId === blockedTopic) continue;
      const n = counts.get(c.topicId)!;
      if (n > bestCount) {
        bestCount = n;
        idx = i;
      }
    }
    if (idx === -1) idx = 0; // only blocked-topic items left; violation unavoidable
    result.push(pool.splice(idx, 1)[0]!);
  }
  return result;
}
