import type { FastifyInstance } from "fastify";
import { sql } from "drizzle-orm";
import { db } from "../db/client.js";
import { unauthorized } from "../lib/errors.js";

export async function dashboardRoutes(app: FastifyInstance) {
  app.get("/api/dashboard", async (req) => {
    if (!req.user) throw unauthorized();
    const userId = req.user.id;

    const [due] = (
      await db.execute(sql`
        select count(*)::int as c from item_memory
        where user_id = ${userId} and due_at <= now()
      `)
    ).rows as { c: number }[];

    const forecast = (
      await db.execute(sql`
        select to_char(d::date, 'YYYY-MM-DD') as date,
               (select count(*)::int from item_memory m
                where m.user_id = ${userId}
                  and m.due_at >= d and m.due_at < d + interval '1 day') as count
        from generate_series(now(), now() + interval '6 days', interval '1 day') d
      `)
    ).rows as { date: string; count: number }[];

    const calibration = (
      await db.execute(sql`
        select split_part(i.topic_id, '.', 1) as track_id,
               count(*) filter (where a.confidence = 'confident' and a.grade = 0)::int as cw,
               count(*) filter (where a.confidence = 'confident')::int as ct,
               count(*)::int as attempts
        from attempts a join items i on i.id = a.item_id
        where a.user_id = ${userId}
        group by 1
      `)
    ).rows as { track_id: string; cw: number; ct: number; attempts: number }[];

    const trackNames = new Map(
      ((await db.execute(sql`select id, name from topics where level = 'track'`)).rows as {
        id: string;
        name: string;
      }[]).map((t) => [t.id, t.name]),
    );

    const worst = (
      await db.execute(sql`
        select i.topic_id, t.name,
               count(*) filter (where a.confidence = 'confident' and a.grade = 0)::float
                 / nullif(count(*) filter (where a.confidence = 'confident'), 0) as rate
        from attempts a
        join items i on i.id = a.item_id
        join topics t on t.id = i.topic_id
        where a.user_id = ${userId}
        group by 1, 2
        having count(*) filter (where a.confidence = 'confident') >= 3
        order by rate desc nulls last
        limit 3
      `)
    ).rows as { topic_id: string; name: string; rate: number | null }[];

    const coverage = (
      await db.execute(sql`
        select split_part(t.id, '.', 1) as track_id,
               count(*)::int as total,
               count(*) filter (where exists (
                 select 1 from chunk_topics ct
                 join chunks c on c.id = ct.chunk_id
                 join sources s on s.id = c.source_id
                 where ct.topic_id = t.id and s.user_id = ${userId}
               ))::int as grounded
        from topics t where t.level = 'subtopic'
        group by 1
      `)
    ).rows as { track_id: string; total: number; grounded: number }[];

    const readiness = (
      await db.execute(sql`
        select i.modality, to_char(a.created_at::date, 'YYYY-MM-DD') as date, avg(a.grade)::float as score
        from attempts a join items i on i.id = a.item_id
        where a.user_id = ${userId} and i.tier = 'production'
        group by 1, 2 order by 2
      `)
    ).rows as { modality: string; date: string; score: number }[];
    const readinessByModality = new Map<string, { date: string; score: number }[]>();
    for (const r of readiness) {
      if (!readinessByModality.has(r.modality)) readinessByModality.set(r.modality, []);
      readinessByModality.get(r.modality)!.push({ date: r.date, score: r.score });
    }

    const volume = (
      await db.execute(sql`
        select to_char(d::date, 'YYYY-MM-DD') as date,
               (select count(*)::int from attempts a
                where a.user_id = ${userId}
                  and a.created_at >= d and a.created_at < d + interval '1 day') as attempts
        from generate_series(now() - interval '55 days', now(), interval '1 day') d
      `)
    ).rows as { date: string; attempts: number }[];

    return {
      reviewLoad: { dueToday: due?.c ?? 0, forecast },
      calibration: calibration.map((c) => ({
        trackId: c.track_id,
        trackName: trackNames.get(c.track_id) ?? c.track_id,
        confidentWrongRate: c.ct > 0 ? c.cw / c.ct : 0,
        attempts: c.attempts,
      })),
      worstCalibrated: worst.map((w) => ({
        topicId: w.topic_id,
        topicName: w.name,
        confidentWrongRate: w.rate ?? 0,
      })),
      coverage: coverage.map((c) => ({
        trackId: c.track_id,
        trackName: trackNames.get(c.track_id) ?? c.track_id,
        groundedSubtopics: c.grounded,
        totalSubtopics: c.total,
      })),
      readiness: [...readinessByModality.entries()].map(([modality, trend]) => ({ modality, trend })),
      volume,
    };
  });

  app.get("/api/llm-usage", async (req) => {
    if (!req.user) throw unauthorized();
    const userId = req.user.id;
    const [today] = (
      await db.execute(sql`
        select count(*)::int as calls, coalesce(sum(cost_usd), 0)::float as cost
        from llm_calls where user_id = ${userId} and created_at >= date_trunc('day', now())
      `)
    ).rows as { calls: number; cost: number }[];
    const [month] = (
      await db.execute(sql`
        select count(*)::int as calls, coalesce(sum(cost_usd), 0)::float as cost
        from llm_calls where user_id = ${userId} and created_at >= date_trunc('month', now())
      `)
    ).rows as { calls: number; cost: number }[];
    const byPurpose = (
      await db.execute(sql`
        select purpose, count(*)::int as calls, coalesce(sum(cost_usd), 0)::float as cost
        from llm_calls where user_id = ${userId} and created_at >= date_trunc('month', now())
        group by purpose order by cost desc
      `)
    ).rows as { purpose: string; calls: number; cost: number }[];
    return {
      today: { calls: today?.calls ?? 0, costUsd: today?.cost ?? 0 },
      month: { calls: month?.calls ?? 0, costUsd: month?.cost ?? 0 },
      byPurpose: byPurpose.map((p) => ({ purpose: p.purpose, calls: p.calls, costUsd: p.cost })),
    };
  });

  app.get("/api/health", async () => {
    await db.execute(sql`select 1`);
    return { ok: true };
  });
}
