import PgBoss from "pg-boss";
import { and, eq, lt, ne, sql } from "drizzle-orm";
import { env } from "../env.js";
import { db } from "../db/client.js";
import { masteryStates, sources, studySessions } from "../db/schema.js";
import { runIngestPipeline } from "../ingest/pipeline.js";
import { topUpBank } from "../items/generate.js";
import { gradeLoopAndDebrief } from "../study/simulator.js";
import { decaySweep } from "../study/mastery-service.js";
import { resetSpendCache } from "../llm/budget.js";

export const QUEUES = {
  ingest: "ingest",
  generateItems: "generate-items",
  gradeProduction: "grade-production",
  nightly: "nightly",
} as const;

let boss: PgBoss | null = null;

/**
 * generate-items jobs used the pg-boss default expiry (15 min). A worker that
 * hung on a stalled provider call sat on the queue for 15 minutes and the
 * learner's "Generate more" button looked dead. 90s is ~3x our p95 for a
 * gen_mcq call, so a hung call now fails fast and is retried.
 */
const GENERATE_JOB_OPTS = {
  retryLimit: 3,
  retryDelay: 30,
  retryBackoff: true,
  expireInSeconds: 90,
};

export async function getBoss(): Promise<PgBoss> {
  if (boss) return boss;
  boss = new PgBoss({ connectionString: env.DATABASE_URL, schema: "pgboss" });
  boss.on("error", (err) => console.error("pg-boss error:", err.message));
  await boss.start();
  return boss;
}

export async function startWorkers(): Promise<void> {
  const b = await getBoss();
  const retry = GENERATE_JOB_OPTS;

  await b.createQueue(QUEUES.ingest).catch(() => {});
  await b.createQueue(QUEUES.generateItems).catch(() => {});
  await b.createQueue(QUEUES.gradeProduction).catch(() => {});
  await b.createQueue(QUEUES.nightly).catch(() => {});

  await b.work<{ sourceId: string }>(QUEUES.ingest, async ([job]) => {
    await runIngestPipeline(job.data.sourceId);
    // on source ready: top up banks for newly-grounded subtopics
    const [src] = await db.select().from(sources).where(eq(sources.id, job.data.sourceId));
    if (src?.status === "ready") {
      const grounded = (
        await db.execute(sql`
          select distinct ct.topic_id from chunk_topics ct
          join chunks c on c.id = ct.chunk_id
          where c.source_id = ${job.data.sourceId}
        `)
      ).rows as { topic_id: string }[];
      for (const g of grounded) {
        await b.send(QUEUES.generateItems, { userId: src.userId, topicId: g.topic_id }, retry);
      }
    }
  });

  await b.work<{ userId: string; topicId: string }>(QUEUES.generateItems, async ([job]) => {
    await topUpBank(job.data.userId, job.data.topicId);
  });

  await b.work<{ sessionId: string }>(QUEUES.gradeProduction, async ([job]) => {
    await gradeLoopAndDebrief(job.data.sessionId);
  });

  await b.work(QUEUES.nightly, async () => {
    await nightlyRun();
  });
  await b.schedule(QUEUES.nightly, "0 3 * * *", {}, { tz: "UTC" });
}

export async function nightlyRun(): Promise<void> {
  resetSpendCache();

  // bank top-up for every started subtopic (§4.2)
  const states = await db
    .select()
    .from(masteryStates)
    .where(ne(masteryStates.tier, "unseen"));
  for (const s of states) {
    try {
      await topUpBank(s.userId, s.topicId);
    } catch {
      break; // budget exhausted: resume next day
    }
  }

  await decaySweep();

  // abandoned-session sweep (§4.3.4): no activity for 2h
  await db
    .update(studySessions)
    .set({ status: "abandoned", endedAt: new Date() })
    .where(
      and(
        eq(studySessions.status, "active"),
        lt(studySessions.startedAt, new Date(Date.now() - 2 * 3600_000)),
      ),
    );
}

export async function enqueueIngest(sourceId: string): Promise<void> {
  const b = await getBoss();
  await b.send(QUEUES.ingest, { sourceId }, { retryLimit: 3, retryDelay: 30, retryBackoff: true });
}

export async function enqueueGenerate(userId: string, topicId: string): Promise<string | null> {
  const b = await getBoss();
  return b.send(QUEUES.generateItems, { userId, topicId }, GENERATE_JOB_OPTS);
}

export async function enqueueLoopGrading(sessionId: string): Promise<void> {
  const b = await getBoss();
  await b.send(QUEUES.gradeProduction, { sessionId }, { retryLimit: 3, retryDelay: 30, retryBackoff: true });
}

export async function stopBoss(): Promise<void> {
  if (boss) await boss.stop();
  boss = null;
}
