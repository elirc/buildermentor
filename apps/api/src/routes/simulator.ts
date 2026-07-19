import type { FastifyInstance } from "fastify";
import { and, eq, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { LoopBlock } from "@shipshape/shared";
import { db } from "../db/client.js";
import { loopDebriefs, loopTemplates, studySessions, items, topics } from "../db/schema.js";
import { startSimulator } from "../study/simulator.js";
import { enqueueLoopGrading } from "../jobs/boss.js";
import { notFound, unauthorized } from "../lib/errors.js";
import { presentItem } from "./present.js";

export async function simulatorRoutes(app: FastifyInstance) {
  app.get("/api/loop-templates", async (req) => {
    if (!req.user) throw unauthorized();
    const rows = await db
      .select()
      .from(loopTemplates)
      .where(or(eq(loopTemplates.builtin, true), eq(loopTemplates.userId, req.user.id)));
    return {
      templates: rows.map((t) => ({ id: t.id, name: t.name, blocks: t.blocks, builtin: t.builtin })),
    };
  });

  app.post("/api/loop-templates", async (req) => {
    if (!req.user) throw unauthorized();
    const body = z.object({ name: z.string().min(1), blocks: z.array(LoopBlock).min(1) }).parse(req.body);
    const [tpl] = await db
      .insert(loopTemplates)
      .values({ userId: req.user.id, name: body.name, blocks: body.blocks, builtin: false })
      .returning();
    return { template: { id: tpl!.id, name: tpl!.name, blocks: tpl!.blocks, builtin: false } };
  });

  app.post("/api/simulator/start", async (req) => {
    if (!req.user) throw unauthorized();
    const body = z.object({ templateId: z.string().uuid() }).parse(req.body);
    const { session, blocks, blockItems } = await startSimulator(req.user.id, body.templateId);

    const allIds = blockItems.flat();
    const { inArray } = await import("drizzle-orm");
    const rows2 = allIds.length
      ? await db
          .select({ item: items, topicName: topics.name })
          .from(items)
          .innerJoin(topics, eq(items.topicId, topics.id))
          .where(inArray(items.id, allIds))
      : [];
    const byId2 = new Map(rows2.map((r) => [r.item.id, r]));

    return {
      session: {
        id: session.id,
        kind: "simulator",
        blocks: blocks.map((b, i) => ({
          ...b,
          items: blockItems[i]!
            .map((id) => byId2.get(id))
            .filter((r): r is NonNullable<typeof r> => !!r)
            .map((r) => presentItem(r.item, r.topicName)),
        })),
      },
    };
  });

  app.post("/api/simulator/:sessionId/finish", async (req) => {
    if (!req.user) throw unauthorized();
    const { sessionId } = z.object({ sessionId: z.string().uuid() }).parse(req.params);
    const [session] = await db
      .select()
      .from(studySessions)
      .where(and(eq(studySessions.id, sessionId), eq(studySessions.userId, req.user.id)));
    if (!session) throw notFound("Session not found");
    await enqueueLoopGrading(sessionId);
    return { status: "grading" };
  });

  app.get("/api/simulator/:sessionId/debrief", async (req) => {
    if (!req.user) throw unauthorized();
    const { sessionId } = z.object({ sessionId: z.string().uuid() }).parse(req.params);
    const [session] = await db
      .select()
      .from(studySessions)
      .where(and(eq(studySessions.id, sessionId), eq(studySessions.userId, req.user.id)));
    if (!session) throw notFound("Session not found");
    const [debrief] = await db.select().from(loopDebriefs).where(eq(loopDebriefs.sessionId, sessionId));
    if (!debrief) return { status: "grading" };
    return { status: "ready", debrief: debrief.summary };
  });
}
