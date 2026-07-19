import { and, eq } from "drizzle-orm";
import {
  McqPayload,
  McqResponse,
  RecallPayload,
  TextResponse,
  UserSettings,
  type AttemptResult,
  type Modality,
  type SelfGrade,
} from "@shipshape/shared";
import { db } from "../db/client.js";
import { attempts, itemMemory, items, users } from "../db/schema.js";
import { review } from "../scheduler/fsrs.js";
import { updateMastery } from "./mastery-service.js";
import { citationsForItem } from "./citations.js";
import {
  gradeBehavioralAnswer,
  gradeCodeReviewAnswer,
  gradeDesignAnswer,
  gradeRecallAnswer,
} from "./grading.js";
import { badRequest, notFound } from "../lib/errors.js";
import { BudgetExceededError } from "../llm/types.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function applyMemoryUpdate(
  userId: string,
  itemId: string,
  grade: number,
  confidence: string | null | undefined,
  now = new Date(),
): Promise<Date> {
  const [prev] = await db
    .select()
    .from(itemMemory)
    .where(and(eq(itemMemory.userId, userId), eq(itemMemory.itemId, itemId)));

  const elapsedDays = prev ? Math.max(0, (now.getTime() - prev.lastReview.getTime()) / DAY_MS) : 0;
  const outcome = review(
    prev ? { stability: prev.stability, difficulty: prev.difficulty, reps: prev.reps, lapses: prev.lapses } : null,
    grade,
    elapsedDays,
    confidence,
  );
  const dueAt = new Date(now.getTime() + outcome.intervalDays * DAY_MS);

  await db
    .insert(itemMemory)
    .values({
      userId,
      itemId,
      stability: outcome.state.stability,
      difficulty: outcome.state.difficulty,
      lastReview: now,
      dueAt,
      reps: outcome.state.reps,
      lapses: outcome.state.lapses,
    })
    .onConflictDoUpdate({
      target: [itemMemory.userId, itemMemory.itemId],
      set: {
        stability: outcome.state.stability,
        difficulty: outcome.state.difficulty,
        lastReview: now,
        dueAt,
        reps: outcome.state.reps,
        lapses: outcome.state.lapses,
      },
    });
  return dueAt;
}

async function targetLevel(userId: string): Promise<string> {
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  return UserSettings.parse(u?.settings ?? {}).targetLevel;
}

export interface SubmitArgs {
  userId: string;
  sessionId: string | null;
  context: "study" | "simulator";
  itemId: string;
  response: Record<string, unknown>;
  confidence?: "guess" | "unsure" | "confident";
  elapsedMs?: number;
  /** simulator defers grading of production items */
  deferProductionGrading?: boolean;
}

export async function submitAttempt(args: SubmitArgs): Promise<AttemptResult> {
  const [item] = await db.select().from(items).where(eq(items.id, args.itemId));
  if (!item) throw notFound("Item not found");
  const modality = item.modality as Modality;
  const payload = item.payload as Record<string, unknown>;

  // ---------- MCQ: deterministic ----------
  if (modality === "mcq" || modality === "code_reading_mcq") {
    const p = McqPayload.parse(payload);
    const r = McqResponse.parse(args.response);
    const grade = r.chosen === p.correctOption ? 1 : 0;
    const [attempt] = await db
      .insert(attempts)
      .values({
        userId: args.userId,
        itemId: args.itemId,
        sessionId: args.sessionId,
        context: args.context,
        response: r,
        confidence: args.confidence,
        grade,
        elapsedMs: args.elapsedMs,
      })
      .returning();
    const dueAt = await applyMemoryUpdate(args.userId, args.itemId, grade, args.confidence);
    const gate = await updateMastery(args.userId, item.topicId, "recognition", grade);
    const chosenOpt = p.options.find((o) => o.id === r.chosen);
    const citations = grade === 1
      ? []
      : await citationsForItem(args.userId, item.sourceChunkIds, `${p.stem} ${p.explanation}`, p.explanation);
    return {
      attemptId: attempt!.id,
      itemId: args.itemId,
      grade,
      pending: false,
      correctOption: p.correctOption,
      chosenRationale: chosenOpt?.rationale,
      explanation: p.explanation,
      feedback: null,
      citations,
      memory: { dueAt: dueAt.toISOString() },
      gateProgress: gate,
    };
  }

  // ---------- Recall: two-step ----------
  if (modality === "recall" || modality === "code_reading_recall") {
    const p = RecallPayload.parse(payload);
    const r = TextResponse.parse(args.response);
    // run the LLM check now; store as provisional
    let llmGrade: 0 | 0.5 | 1 | null = null;
    let note = "";
    let covered: number[] = [];
    let callId: string | null = null;
    try {
      const check = await gradeRecallAnswer({
        userId: args.userId,
        payload: p,
        responseText: r.text,
      });
      llmGrade = check.llmGrade;
      note = check.note;
      covered = check.coveredKeyPoints;
      callId = check.callId;
    } catch (err) {
      if (!(err instanceof BudgetExceededError)) {
        // grading failure degrades to self-grade (§7.1)
      }
      llmGrade = null;
    }
    const [attempt] = await db
      .insert(attempts)
      .values({
        userId: args.userId,
        itemId: args.itemId,
        sessionId: args.sessionId,
        context: args.context,
        response: r,
        confidence: args.confidence,
        grade: llmGrade ?? 0, // provisional; finalized on self-grade
        feedback: { llmGrade, note, disagreed: false, coveredKeyPoints: covered },
        gradingCallId: callId,
        elapsedMs: args.elapsedMs,
      })
      .returning();
    return {
      attemptId: attempt!.id,
      itemId: args.itemId,
      grade: null,
      pending: true,
      modelAnswer: p.modelAnswer,
      keyPoints: p.keyPoints,
      explanation: p.explanation,
      feedback: null, // checker note revealed after self-grade
      citations: [],
      memory: null,
      gateProgress: null,
    };
  }

  // ---------- Production ----------
  const r = TextResponse.parse(args.response);
  if (args.deferProductionGrading) {
    const [attempt] = await db
      .insert(attempts)
      .values({
        userId: args.userId,
        itemId: args.itemId,
        sessionId: args.sessionId,
        context: args.context,
        response: r,
        confidence: args.confidence,
        grade: 0, // provisional; async grading job finalizes
        feedback: { pending: true },
        elapsedMs: args.elapsedMs,
      })
      .returning();
    return {
      attemptId: attempt!.id,
      itemId: args.itemId,
      grade: null,
      pending: true,
      feedback: null,
      citations: [],
      memory: null,
      gateProgress: null,
    };
  }

  const graded = await gradeProductionResponse(args.userId, modality, payload, r.text);
  const [attempt] = await db
    .insert(attempts)
    .values({
      userId: args.userId,
      itemId: args.itemId,
      sessionId: args.sessionId,
      context: args.context,
      response: r,
      confidence: args.confidence,
      grade: graded.grade,
      feedback: graded.feedback,
      gradingCallId: graded.callId,
      elapsedMs: args.elapsedMs,
    })
    .returning();
  const dueAt = await applyMemoryUpdate(args.userId, args.itemId, graded.grade, args.confidence);
  const gate = await updateMastery(args.userId, item.topicId, "production", graded.grade);
  const stemText =
    modality === "system_design"
      ? String(payload.scenario)
      : modality === "behavioral"
        ? String(payload.question)
        : String(payload.code);
  const citations =
    graded.grade < 1
      ? await citationsForItem(args.userId, item.sourceChunkIds, stemText, "")
      : [];
  return {
    attemptId: attempt!.id,
    itemId: args.itemId,
    grade: graded.grade,
    pending: false,
    feedback: graded.feedback,
    citations,
    memory: { dueAt: dueAt.toISOString() },
    gateProgress: gate,
  };
}

export async function gradeProductionResponse(
  userId: string,
  modality: Modality,
  payload: unknown,
  text: string,
): Promise<{ grade: 0 | 0.5 | 1; feedback: unknown; callId: string | null }> {
  if (modality === "system_design") {
    const g = await gradeDesignAnswer({ userId, payload, responseText: text });
    return { grade: g.grade, feedback: g.feedback, callId: g.callId };
  }
  if (modality === "behavioral") {
    const g = await gradeBehavioralAnswer({
      userId,
      payload,
      responseText: text,
      targetLevel: await targetLevel(userId),
    });
    return { grade: g.grade, feedback: g.feedback, callId: g.callId };
  }
  if (modality === "code_review") {
    const g = await gradeCodeReviewAnswer({ userId, payload, responseText: text });
    return { grade: g.grade, feedback: g.feedback, callId: g.callId };
  }
  throw badRequest("bad_modality", `Not a production modality: ${modality}`);
}

/** Step 2 of the recall flow (§4.4.2 / §6.4). */
export async function applySelfGrade(
  userId: string,
  attemptId: string,
  selfGrade: SelfGrade,
): Promise<AttemptResult> {
  const [attempt] = await db
    .select()
    .from(attempts)
    .where(and(eq(attempts.id, attemptId), eq(attempts.userId, userId)));
  if (!attempt) throw notFound("Attempt not found");
  if (attempt.selfGrade) throw badRequest("already_graded", "Self-grade already recorded");
  const [item] = await db.select().from(items).where(eq(items.id, attempt.itemId));
  if (!item) throw notFound("Item gone");
  const p = RecallPayload.parse(item.payload);
  const responseText = (attempt.response as { text?: string }).text ?? "";

  const selfNumeric = selfGrade === "got_it" ? 1 : selfGrade === "partial" ? 0.5 : 0;
  const fb = (attempt.feedback ?? {}) as {
    llmGrade: 0 | 0.5 | 1 | null;
    note?: string;
    coveredKeyPoints?: number[];
  };

  // §4.4.2: LLM grade wins when answer >= 20 chars and check succeeded
  let effective: number;
  let disagreed = false;
  if (fb.llmGrade !== null && fb.llmGrade !== undefined && responseText.length >= 20) {
    effective = fb.llmGrade;
    disagreed = Math.abs(fb.llmGrade - selfNumeric) >= 0.5;
  } else {
    effective = selfNumeric;
  }

  const feedback = {
    llmGrade: fb.llmGrade ?? null,
    note: fb.note ?? "",
    disagreed,
    coveredKeyPoints: fb.coveredKeyPoints ?? [],
  };

  await db
    .update(attempts)
    .set({ selfGrade, grade: effective, feedback })
    .where(eq(attempts.id, attemptId));

  const dueAt = await applyMemoryUpdate(userId, attempt.itemId, effective, attempt.confidence);
  const gate = await updateMastery(userId, item.topicId, "recall", effective);
  const citations =
    effective < 1
      ? await citationsForItem(userId, item.sourceChunkIds, `${p.stem} ${p.modelAnswer}`, p.explanation)
      : [];

  return {
    attemptId,
    itemId: attempt.itemId,
    grade: effective,
    pending: false,
    modelAnswer: p.modelAnswer,
    keyPoints: p.keyPoints,
    explanation: p.explanation,
    feedback,
    citations,
    memory: { dueAt: dueAt.toISOString() },
    gateProgress: gate,
  };
}
