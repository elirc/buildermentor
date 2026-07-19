import type { FastifyInstance } from "fastify";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/client.js";
import { topics } from "../db/schema.js";
import { badRequest, notFound, unauthorized } from "../lib/errors.js";

export async function taxonomyRoutes(app: FastifyInstance) {
  app.get("/api/taxonomy", async (req) => {
    if (!req.user) throw unauthorized();
    const userId = req.user.id;
    const rows = (
      await db.execute(sql`
        select t.*,
          ms.tier as m_tier, ms.mastery_score,
          (select count(*)::int from item_memory m
             join items i on i.id = m.item_id
             where m.user_id = ${userId} and i.topic_id = t.id and m.due_at <= now()) as due_count,
          (select count(*)::int from chunk_topics ct
             join chunks c on c.id = ct.chunk_id
             join sources s on s.id = c.source_id
             where ct.topic_id = t.id and s.user_id = ${userId}) as grounding_count,
          (select count(*)::int from attempts a join items i on i.id = a.item_id
             where a.user_id = ${userId} and i.topic_id = t.id
               and a.confidence = 'confident' and a.grade = 0) as cw,
          (select count(*)::int from attempts a join items i on i.id = a.item_id
             where a.user_id = ${userId} and i.topic_id = t.id
               and a.confidence = 'confident') as ctotal
        from topics t
        left join mastery_states ms on ms.topic_id = t.id and ms.user_id = ${userId}
        order by t.id
      `)
    ).rows as Record<string, unknown>[];

    return {
      nodes: rows.map((r) => ({
        id: r.id,
        parentId: r.parent_id,
        name: r.name,
        description: r.description,
        level: r.level,
        midExpectation: r.mid_expectation,
        seniorExpectation: r.senior_expectation,
        productionModality: r.production_modality,
        builtin: r.builtin,
        mastery:
          r.level === "subtopic"
            ? {
                tier: (r.m_tier as string) ?? "unseen",
                masteryScore: Number(r.mastery_score ?? 0),
                dueCount: Number(r.due_count ?? 0),
                groundingChunkCount: Number(r.grounding_count ?? 0),
                calibration: {
                  confidentWrongRate:
                    Number(r.ctotal) > 0 ? Number(r.cw) / Number(r.ctotal) : 0,
                },
              }
            : null,
      })),
    };
  });

  app.post("/api/topics", async (req) => {
    if (!req.user) throw unauthorized();
    const body = z
      .object({ parentId: z.string(), name: z.string().min(1), description: z.string().min(1) })
      .parse(req.body);
    const [parent] = await db.select().from(topics).where(eq(topics.id, body.parentId));
    if (!parent) throw notFound("Parent not found");
    const slug = `${body.parentId}.custom.${body.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}`;
    const [topic] = await db
      .insert(topics)
      .values({
        id: slug,
        parentId: body.parentId,
        name: body.name,
        description: body.description,
        level: "subtopic",
        builtin: false,
        createdBy: req.user.id,
      })
      .returning();
    return { topic };
  });

  app.patch("/api/topics/:id", async (req) => {
    if (!req.user) throw unauthorized();
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const body = z
      .object({ name: z.string().optional(), description: z.string().optional() })
      .parse(req.body);
    const [topic] = await db.select().from(topics).where(eq(topics.id, id));
    if (!topic) throw notFound("Topic not found");
    if (topic.builtin) throw badRequest("builtin", "Built-in nodes cannot be edited");
    const [updated] = await db
      .update(topics)
      .set({ name: body.name ?? topic.name, description: body.description ?? topic.description })
      .where(eq(topics.id, id))
      .returning();
    return { topic: updated };
  });
}
