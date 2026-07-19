import type { FastifyInstance } from "fastify";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import {
  SelfGradeRequest,
  SubmitAttemptRequest,
  UserSettings,
  type SessionSummary,
} from "@shipshape/shared";
import { db } from "../db/client.js";
import { attempts, items, studySessions, topics } from "../db/schema.js";
import { composeSession } from "../study/composer.js";
import { applySelfGrade, submitAttempt } from "../study/attempts.js";
import { loadSnapshot } from "../study/mastery-service.js";
import { gateDetail } from "../scheduler/mastery.js";
import { badRequest, notFound, unauthorized } from "../lib/errors.js";

export async function studyRoutes(app: FastifyInstance) {
  app.post("/api/study-sessions", async (req) => {
    if (!req.user) throw unauthorized();
    const body = z
      .object({ size: z.number().int().min(1).max(30).optional(), topicFilter: z.array(z.string()).optional() })
      .parse(req.body ?? {});
    const settings = UserSettings.parse(req.user.settings ?? {});
    const size = body.size ?? settings.sessionSize;

    const itemIds = await composeSession(req.user.id, size, body.topicFilter);
    if (itemIds.length === 0) {
      throw badRequest("no_items", "No items available — upload a source or generate items for a topic first.");
    }
    const [session] = await db
      .insert(studySessions)
      .values({ userId: req.user.id, kind: "study", plannedItemIds: itemIds })
      .returning();
    const presentable = await presentAll(itemIds);
    return { session: { id: session!.id, kind: "study", items: presentable } };
  });

  app.get("/api/study-sessions/:id", async (req) => {
    if (!req.user) throw unauthorized();
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const [session] = await db
      .select()
      .from(studySessions)
      .where(and(eq(studySessions.id, id), eq(studySessions.userId, req.user.id)));
    if (!session) throw notFound("Session not found");
    const presentable = await presentAll(session.plannedItemIds);
    const attemptRows = await db
      .select()
      .from(attempts)
      .where(eq(attempts.sessionId, id))
      .orderBy(attempts.createdAt);
    return {
      session: { id: session.id, kind: session.kind, status: session.status, items: presentable },
      attempts: attemptRows.map((a) => ({
        attemptId: a.id,
        itemId: a.itemId,
        grade: a.grade,
        selfGrade: a.selfGrade,
        confidence: a.confidence,
        feedback: a.feedback,
      })),
    };
  });

  app.post("/api/study-sessions/:id/attempts", async (req) => {
    if (!req.user) throw unauthorized();
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const body = SubmitAttemptRequest.parse(req.body);
    const [session] = await db
      .select()
      .from(studySessions)
      .where(and(eq(studySessions.id, id), eq(studySessions.userId, req.user.id)));
    if (!session) throw notFound("Session not found");
    if (session.status !== "active") throw badRequest("session_closed", "Session is not active");

    const result = await submitAttempt({
      userId: req.user.id,
      sessionId: id,
      context: session.kind === "simulator" ? "simulator" : "study",
      itemId: body.itemId,
      response: body.response,
      confidence: body.confidence,
      elapsedMs: body.elapsedMs,
      deferProductionGrading: session.kind === "simulator",
    });
    return { result };
  });

  app.post("/api/attempts/:id/self-grade", async (req) => {
    if (!req.user) throw unauthorized();
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const body = SelfGradeRequest.parse(req.body);
    const result = await applySelfGrade(req.user.id, id, body.selfGrade);
    return { result };
  });

  app.post("/api/study-sessions/:id/complete", async (req) => {
    if (!req.user) throw unauthorized();
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const [session] = await db
      .select()
      .from(studySessions)
      .where(and(eq(studySessions.id, id), eq(studySessions.userId, req.user.id)));
    if (!session) throw notFound("Session not found");
    await db
      .update(studySessions)
      .set({ status: "completed", endedAt: new Date() })
      .where(eq(studySessions.id, id));

    const rows = await db
      .select({ attempt: attempts, item: items, topicName: topics.name })
      .from(attempts)
      .innerJoin(items, eq(attempts.itemId, items.id))
      .innerJoin(topics, eq(items.topicId, topics.id))
      .where(eq(attempts.sessionId, id));

    const byTopic = new Map<string, { topicId: string; topicName: string; attempted: number; correct: number }>();
    let confidentWrong = 0;
    for (const r of rows) {
      const t = byTopic.get(r.item.topicId) ?? {
        topicId: r.item.topicId,
        topicName: r.topicName,
        attempted: 0,
        correct: 0,
      };
      t.attempted++;
      if (r.attempt.grade >= 1) t.correct++;
      byTopic.set(r.item.topicId, t);
      if (r.attempt.confidence === "confident" && r.attempt.grade === 0) confidentWrong++;
    }

    const gates = [];
    for (const topicId of byTopic.keys()) {
      const snap = await loadSnapshot(req.user.id, topicId);
      const d = gateDetail(snap);
      gates.push({
        topicId,
        topicName: byTopic.get(topicId)!.topicName,
        currentTier: snap.tier,
        nextTier: d.nextTier,
        progress: d.progress,
        detail: d.detail,
        advanced: false,
      });
    }

    const attempted = rows.length;
    const summary: SessionSummary = {
      sessionId: id,
      totalItems: session.plannedItemIds.length,
      attempted,
      accuracy: attempted ? rows.reduce((s, r) => s + r.attempt.grade, 0) / attempted : 0,
      byTopic: [...byTopic.values()],
      gates,
      confidentWrongCount: confidentWrong,
    };
    return { summary };
  });
}

async function presentAll(itemIds: string[]) {
  if (itemIds.length === 0) return [];
  const { presentItem } = await import("./present.js");
  const rows = await db
    .select({ item: items, topicName: topics.name })
    .from(items)
    .innerJoin(topics, eq(items.topicId, topics.id))
    .where(inArray(items.id, itemIds));
  const byId = new Map(rows.map((r) => [r.item.id, r]));
  return itemIds
    .map((id) => byId.get(id))
    .filter((r): r is NonNullable<typeof r> => !!r)
    .map((r) => presentItem(r.item, r.topicName));
}
