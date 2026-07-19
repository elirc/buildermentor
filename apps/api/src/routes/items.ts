import type { FastifyInstance } from "fastify";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/client.js";
import { attempts, items, topics } from "../db/schema.js";
import { enqueueGenerate } from "../jobs/boss.js";
import { notFound, unauthorized } from "../lib/errors.js";

export async function itemRoutes(app: FastifyInstance) {
  app.get("/api/topics/:id/items", async (req) => {
    if (!req.user) throw unauthorized();
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const rows = await db
      .select()
      .from(items)
      .where(eq(items.topicId, id))
      .orderBy(desc(items.createdAt));
    return {
      items: rows.map((i) => {
        const p = i.payload as Record<string, unknown>;
        const stem =
          (p.stem as string) ?? (p.scenario as string) ?? (p.question as string) ?? (p.code as string) ?? "";
        return {
          id: i.id,
          modality: i.modality,
          tier: i.tier,
          difficulty: i.difficulty,
          status: i.status,
          stem: stem.slice(0, 240),
          grounded: i.sourceChunkIds.length > 0,
          createdAt: i.createdAt,
        };
      }),
    };
  });

  app.get("/api/topics/:id/detail", async (req) => {
    if (!req.user) throw unauthorized();
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const [topic] = await db.select().from(topics).where(eq(topics.id, id));
    if (!topic) throw notFound("Topic not found");
    const history = (
      await db.execute(sql`
        select to_char(a.created_at::date, 'YYYY-MM-DD') as date,
               count(*)::int as attempts, avg(a.grade)::float as accuracy,
               bool_or(a.context = 'simulator') as has_simulator
        from attempts a join items i on i.id = a.item_id
        where a.user_id = ${req.user.id} and i.topic_id = ${id}
        group by 1 order by 1
      `)
    ).rows;
    const grounding = (
      await db.execute(sql`
        select c.id as chunk_id, s.title as source_title, s.id as source_id,
               c.heading_path, c.page_number, ct.confidence
        from chunk_topics ct
        join chunks c on c.id = ct.chunk_id
        join sources s on s.id = c.source_id
        where ct.topic_id = ${id} and s.user_id = ${req.user.id}
        order by ct.confidence desc limit 20
      `)
    ).rows;
    return { topic, history, grounding };
  });

  app.post("/api/topics/:id/generate", async (req) => {
    if (!req.user) throw unauthorized();
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const [topic] = await db.select().from(topics).where(eq(topics.id, id));
    if (!topic) throw notFound("Topic not found");
    const jobId = await enqueueGenerate(req.user.id, id);
    return { jobId };
  });

  app.post("/api/items/:id/retire", async (req, reply) => {
    if (!req.user) throw unauthorized();
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const [item] = await db.select().from(items).where(eq(items.id, id));
    if (!item) throw notFound("Item not found");
    await db.update(items).set({ status: "retired" }).where(eq(items.id, id));
    return reply.code(204).send();
  });
}
