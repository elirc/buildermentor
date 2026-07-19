import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { LoopBlock, UserSettings, type Debrief, type Modality } from "@shipshape/shared";
import { db } from "../db/client.js";
import { attempts, items, loopDebriefs, loopTemplates, masteryStates, studySessions, users } from "../db/schema.js";
import { callLlm } from "../llm/callLlm.js";
import { debriefPrompt, DEBRIEF_VERSION } from "../llm/prompts/grade.js";
import { gradeProductionResponse, applyMemoryUpdate } from "./attempts.js";
import { updateMastery } from "./mastery-service.js";
import { notFound, badRequest } from "../lib/errors.js";

const DebriefLlmResult = z.object({
  blocks: z.array(z.object({ modality: z.string(), summary: z.string() })),
  overall: z.object({
    signal: z.enum(["strong", "mixed", "not_yet"]),
    summary: z.string(),
    improvements: z.array(z.string()).min(1),
  }),
});

/** Pick items for a simulator block (§4.6 selection rules). */
async function pickBlockItems(
  userId: string,
  block: z.infer<typeof LoopBlock>,
  exclude: Set<string>,
): Promise<string[]> {
  const fourteenDaysAgo = new Date(Date.now() - 14 * 86400000);
  const recentlyAttempted = (
    await db
      .select({ itemId: attempts.itemId })
      .from(attempts)
      .where(and(eq(attempts.userId, userId), gte(attempts.createdAt, fourteenDaysAgo)))
  ).map((r) => r.itemId);

  const isProduction = ["system_design", "behavioral", "code_review"].includes(block.modality);
  const states = await db.select().from(masteryStates).where(eq(masteryStates.userId, userId));
  const tierRank: Record<string, number> = {
    unseen: 0, recognition: 1, recall: 2, production: 3, proficient: 4, decaying: 3,
  };
  const eligibleTopics = states
    .filter((s) => (isProduction ? tierRank[s.tier]! >= 2 : true))
    .sort((a, b) => tierRank[b.tier]! - tierRank[a.tier]!)
    .map((s) => s.topicId);

  const conditions = [
    eq(items.modality, block.modality as Modality),
    eq(items.status, "active"),
    eq(items.difficulty, block.difficulty),
  ];
  if (block.topicFilter?.length) conditions.push(inArray(items.topicId, block.topicFilter));

  let rows = await db
    .select({ id: items.id, topicId: items.topicId })
    .from(items)
    .where(and(...conditions))
    .limit(200);
  // relax difficulty if empty
  if (rows.length === 0) {
    rows = await db
      .select({ id: items.id, topicId: items.topicId })
      .from(items)
      .where(
        and(
          eq(items.modality, block.modality as Modality),
          eq(items.status, "active"),
          ...(block.topicFilter?.length ? [inArray(items.topicId, block.topicFilter)] : []),
        ),
      )
      .limit(200);
  }

  const recent = new Set(recentlyAttempted);
  const preferred = rows.filter((r) => eligibleTopics.includes(r.topicId) && !recent.has(r.id) && !exclude.has(r.id));
  const fallback = rows.filter((r) => !recent.has(r.id) && !exclude.has(r.id) && !preferred.includes(r));
  const pool = [...preferred, ...fallback];
  return pool.slice(0, block.itemCount).map((r) => r.id);
}

export async function startSimulator(userId: string, templateId: string) {
  const [tpl] = await db.select().from(loopTemplates).where(eq(loopTemplates.id, templateId));
  if (!tpl) throw notFound("Template not found");
  if (tpl.userId && tpl.userId !== userId) throw notFound("Template not found");
  const blocks = z.array(LoopBlock).parse(tpl.blocks);

  const exclude = new Set<string>();
  const blockItems: string[][] = [];
  for (const block of blocks) {
    const ids = await pickBlockItems(userId, block, exclude);
    ids.forEach((id) => exclude.add(id));
    blockItems.push(ids);
  }
  if (blockItems.every((b) => b.length === 0)) {
    throw badRequest("no_items", "No items available for this loop — study some topics first so banks fill.");
  }

  const [session] = await db
    .insert(studySessions)
    .values({
      userId,
      kind: "simulator",
      templateId,
      plannedItemIds: blockItems.flat(),
    })
    .returning();

  return { session: session!, blocks, blockItems };
}

/** Grade all deferred production attempts of the session, then write the debrief. */
export async function gradeLoopAndDebrief(sessionId: string): Promise<void> {
  const [session] = await db.select().from(studySessions).where(eq(studySessions.id, sessionId));
  if (!session) return;
  const userId = session.userId;

  const rows = await db
    .select({ attempt: attempts, item: items })
    .from(attempts)
    .innerJoin(items, eq(attempts.itemId, items.id))
    .where(eq(attempts.sessionId, sessionId))
    .orderBy(attempts.createdAt);

  // grade deferred production attempts
  for (const { attempt, item } of rows) {
    const fb = attempt.feedback as { pending?: boolean } | null;
    if (!fb?.pending) continue;
    try {
      const text = (attempt.response as { text?: string }).text ?? "";
      const graded = await gradeProductionResponse(userId, item.modality as Modality, item.payload, text);
      await db
        .update(attempts)
        .set({ grade: graded.grade, feedback: graded.feedback, gradingCallId: graded.callId })
        .where(eq(attempts.id, attempt.id));
      await applyMemoryUpdate(userId, attempt.itemId, graded.grade, attempt.confidence);
      await updateMastery(userId, item.topicId, "production", graded.grade);
    } catch {
      await db
        .update(attempts)
        .set({ feedback: { pending: true, error: "grading_failed" } })
        .where(eq(attempts.id, attempt.id));
    }
  }

  // rebuild block structure from the template
  const [tpl] = session.templateId
    ? await db.select().from(loopTemplates).where(eq(loopTemplates.id, session.templateId))
    : [];
  const blocks = tpl ? z.array(LoopBlock).parse(tpl.blocks) : [];

  const fresh = await db
    .select({ attempt: attempts, item: items })
    .from(attempts)
    .innerJoin(items, eq(attempts.itemId, items.id))
    .where(eq(attempts.sessionId, sessionId))
    .orderBy(attempts.createdAt);

  const blocksJson = blocks.map((b) => {
    const blockAttempts = fresh.filter((r) => r.item.modality === b.modality);
    return {
      modality: b.modality,
      plannedMinutes: b.minutes,
      usedMs: blockAttempts.reduce((s, r) => s + (r.attempt.elapsedMs ?? 0), 0),
      grades: blockAttempts.map((r) => r.attempt.grade),
      feedback: blockAttempts.map((r) => r.attempt.feedback).slice(0, 5),
    };
  });

  const [user] = await db.select().from(users).where(eq(users.id, userId));
  const targetLevel = UserSettings.parse(user?.settings ?? {}).targetLevel;

  let debriefData: z.infer<typeof DebriefLlmResult>;
  try {
    const prompt = debriefPrompt({ targetLevel, blocksJson: JSON.stringify(blocksJson) });
    const res = await callLlm({
      purpose: "debrief",
      userId,
      promptVersion: DEBRIEF_VERSION,
      system: prompt.system,
      user: prompt.user,
      schema: DebriefLlmResult,
      inputSummary: { sessionId, blocks: blocksJson.length },
      maxTokens: 1500,
      temperature: 0.3,
    });
    debriefData = res.data;
  } catch {
    debriefData = {
      blocks: blocksJson.map((b) => ({ modality: b.modality, summary: "Debrief generation failed — scores below still stand." })),
      overall: { signal: "mixed", summary: "Automated debrief unavailable (budget or provider error).", improvements: ["Retry the debrief later.", "Review weak items via citations."] },
    };
  }

  const summary: Debrief = {
    ...debriefData,
    perBlockScores: blocksJson.map((b) => ({
      modality: b.modality,
      score: b.grades.reduce((s, g) => s + g, 0),
      maxScore: b.grades.length,
    })),
  };

  await db
    .insert(loopDebriefs)
    .values({ sessionId, summary })
    .onConflictDoUpdate({ target: loopDebriefs.sessionId, set: { summary } });
  await db
    .update(studySessions)
    .set({ status: "completed", endedAt: new Date() })
    .where(eq(studySessions.id, sessionId));
}
