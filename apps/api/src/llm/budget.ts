import { sql } from "drizzle-orm";
import { UserSettings } from "@shipshape/shared";
import { db } from "../db/client.js";

// Cached today's-spend counter per user; recomputed hourly (§11.3).
const cache = new Map<string, { spend: number; computedAt: number }>();
const HOUR = 60 * 60 * 1000;

export async function todaysSpendUsd(userId: string): Promise<number> {
  const hit = cache.get(userId);
  if (hit && Date.now() - hit.computedAt < HOUR) return hit.spend;
  const res = await db.execute(sql`
    select coalesce(sum(cost_usd), 0)::float as spend
    from llm_calls
    where user_id = ${userId} and created_at >= date_trunc('day', now())
  `);
  const spend = (res.rows[0] as { spend: number }).spend;
  cache.set(userId, { spend, computedAt: Date.now() });
  return spend;
}

export function addToSpendCache(userId: string, costUsd: number) {
  const hit = cache.get(userId);
  if (hit) hit.spend += costUsd;
}

export function resetSpendCache() {
  cache.clear();
}

export async function dailyBudgetUsd(userId: string): Promise<number> {
  const res = await db.execute(sql`select settings from users where id = ${userId}`);
  const settings = UserSettings.parse((res.rows[0] as { settings: unknown })?.settings ?? {});
  return settings.dailyLlmBudgetUsd;
}

export async function wouldExceedBudget(userId: string | null): Promise<boolean> {
  if (!userId) return false;
  const [spend, budget] = await Promise.all([todaysSpendUsd(userId), dailyBudgetUsd(userId)]);
  return spend >= budget;
}
