import fs from "node:fs";
import path from "node:path";
import type { FastifyInstance } from "fastify";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/client.js";
import { chunks, nodeProposals, sources, topics, chunkTopics, items } from "../db/schema.js";
import { sourcesDir } from "../env.js";
import { enqueueIngest } from "../jobs/boss.js";
import { fetchUrlToMarkdown, kindFromFilename } from "../ingest/parse.js";
import { ingestProgress } from "../ingest/pipeline.js";
import { badRequest, notFound, unauthorized } from "../lib/errors.js";

const MAX_UPLOAD = 50 * 1024 * 1024;

export async function sourceRoutes(app: FastifyInstance) {
  app.post("/api/sources", async (req) => {
    if (!req.user) throw unauthorized();

    if (req.isMultipart()) {
      const file = await req.file({ limits: { fileSize: MAX_UPLOAD } });
      if (!file) throw badRequest("no_file", "No file in upload");
      const kind = kindFromFilename(file.filename);
      const [source] = await db
        .insert(sources)
        .values({ userId: req.user.id, title: file.filename.replace(/\.[^.]+$/, ""), kind })
        .returning();
      const dir = path.join(sourcesDir, source!.id);
      fs.mkdirSync(dir, { recursive: true });
      const ext = file.filename.split(".").pop();
      const filePath = path.join(dir, `original.${ext}`);
      await new Promise<void>((resolve, reject) => {
        const ws = fs.createWriteStream(filePath);
        file.file.pipe(ws).on("finish", () => resolve()).on("error", reject);
      });
      if (file.file.truncated) {
        fs.rmSync(dir, { recursive: true, force: true });
        await db.delete(sources).where(eq(sources.id, source!.id));
        throw badRequest("too_large", "File exceeds the 50 MB limit");
      }
      await db.update(sources).set({ filePath }).where(eq(sources.id, source!.id));
      await enqueueIngest(source!.id);
      return { source: { ...source!, filePath } };
    }

    const body = z.object({ url: z.string().url(), title: z.string().optional() }).parse(req.body);
    const { markdown, title } = await fetchUrlToMarkdown(body.url);
    const [source] = await db
      .insert(sources)
      .values({ userId: req.user.id, title: body.title ?? title, kind: "url", originUrl: body.url })
      .returning();
    const dir = path.join(sourcesDir, source!.id);
    fs.mkdirSync(dir, { recursive: true });
    const filePath = path.join(dir, "original.md");
    fs.writeFileSync(filePath, markdown, "utf8");
    await db.update(sources).set({ filePath }).where(eq(sources.id, source!.id));
    await enqueueIngest(source!.id);
    return { source: source! };
  });

  app.get("/api/sources", async (req) => {
    if (!req.user) throw unauthorized();
    const rows = (
      await db.execute(sql`
        select s.*, (select count(*)::int from chunks c where c.source_id = s.id) as chunk_count
        from sources s where s.user_id = ${req.user.id}
        order by s.created_at desc
      `)
    ).rows as Record<string, unknown>[];
    return {
      sources: rows.map((r) => ({
        id: r.id,
        title: r.title,
        kind: r.kind,
        originUrl: r.origin_url,
        status: r.status,
        errorMessage: r.error_message,
        chunkCount: r.chunk_count,
        createdAt: r.created_at,
      })),
    };
  });

  app.get("/api/sources/:id", async (req) => {
    if (!req.user) throw unauthorized();
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const [src] = await db
      .select()
      .from(sources)
      .where(and(eq(sources.id, id), eq(sources.userId, req.user.id)));
    if (!src) throw notFound("Source not found");
    const coverage = (
      await db.execute(sql`
        select ct.topic_id, count(*)::int as chunk_count
        from chunk_topics ct join chunks c on c.id = ct.chunk_id
        where c.source_id = ${id}
        group by ct.topic_id order by chunk_count desc
      `)
    ).rows;
    return { source: src, coverage };
  });

  app.get("/api/sources/:id/content", async (req) => {
    if (!req.user) throw unauthorized();
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const [src] = await db
      .select()
      .from(sources)
      .where(and(eq(sources.id, id), eq(sources.userId, req.user.id)));
    if (!src?.markdownPath || !fs.existsSync(src.markdownPath)) throw notFound("No extracted content");
    const chunkRows = await db
      .select({ id: chunks.id, charStart: chunks.charStart, charEnd: chunks.charEnd, headingPath: chunks.headingPath })
      .from(chunks)
      .where(eq(chunks.sourceId, id))
      .orderBy(chunks.ordinal);
    return { markdown: fs.readFileSync(src.markdownPath, "utf8"), chunks: chunkRows };
  });

  app.get("/api/sources/:id/status", async (req) => {
    if (!req.user) throw unauthorized();
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const [src] = await db
      .select({ userId: sources.userId })
      .from(sources)
      .where(eq(sources.id, id));
    if (!src || src.userId !== req.user.id) throw notFound("Source not found");
    const progress = await ingestProgress(id);
    return progress;
  });

  app.delete("/api/sources/:id", async (req, reply) => {
    if (!req.user) throw unauthorized();
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const [src] = await db
      .select()
      .from(sources)
      .where(and(eq(sources.id, id), eq(sources.userId, req.user.id)));
    if (!src) throw notFound("Source not found");
    // items keep existing but lose provenance (§6.2)
    const chunkIds = (
      await db.select({ id: chunks.id }).from(chunks).where(eq(chunks.sourceId, id))
    ).map((c) => c.id);
    if (chunkIds.length > 0) {
      await db.execute(sql`
        update items set source_chunk_ids = '{}'
        where source_chunk_ids && ${sql.raw(`'{${chunkIds.join(",")}}'::uuid[]`)}
      `);
    }
    await db.delete(sources).where(eq(sources.id, id));
    fs.rmSync(path.join(sourcesDir, id), { recursive: true, force: true });
    return reply.code(204).send();
  });

  app.get("/api/proposals", async (req) => {
    if (!req.user) throw unauthorized();
    const rows = (
      await db.execute(sql`
        select p.*, s.title as source_title
        from node_proposals p join sources s on s.id = p.source_id
        where s.user_id = ${req.user.id} and p.status = 'pending'
        order by p.created_at desc
      `)
    ).rows as Record<string, unknown>[];
    return {
      proposals: rows.map((r) => ({
        id: r.id,
        sourceId: r.source_id,
        sourceTitle: r.source_title,
        proposedName: r.proposed_name,
        proposedDesc: r.proposed_desc,
        parentTrack: r.parent_track,
        chunkCount: (r.chunk_ids as string[]).length,
        status: r.status,
      })),
    };
  });

  app.post("/api/proposals/:id/accept", async (req) => {
    if (!req.user) throw unauthorized();
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const body = z
      .object({ name: z.string().optional(), description: z.string().optional() })
      .parse(req.body ?? {});
    const [prop] = await db.select().from(nodeProposals).where(eq(nodeProposals.id, id));
    if (!prop || prop.status !== "pending") throw notFound("Proposal not found");

    const name = body.name ?? prop.proposedName;
    const slug = `${prop.parentTrack}.custom.${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}`;
    const [topic] = await db
      .insert(topics)
      .values({
        id: slug,
        parentId: prop.parentTrack,
        name,
        description: body.description ?? prop.proposedDesc,
        level: "subtopic",
        builtin: false,
        createdBy: req.user.id,
      })
      .onConflictDoNothing()
      .returning();
    const topicId = topic?.id ?? slug;
    for (const chunkId of prop.chunkIds) {
      await db
        .insert(chunkTopics)
        .values({ chunkId, topicId, confidence: 0.5 })
        .onConflictDoNothing();
    }
    await db.update(nodeProposals).set({ status: "accepted" }).where(eq(nodeProposals.id, id));
    return { topic: topic ?? { id: topicId, name } };
  });

  app.post("/api/proposals/:id/dismiss", async (req, reply) => {
    if (!req.user) throw unauthorized();
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    await db.update(nodeProposals).set({ status: "dismissed" }).where(eq(nodeProposals.id, id));
    return reply.code(204).send();
  });
}
