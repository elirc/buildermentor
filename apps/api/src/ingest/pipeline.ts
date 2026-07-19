import { eq, sql, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/client.js";
import { chunks, chunkTopics, nodeProposals, sources, topics } from "../db/schema.js";
import { chunkMarkdown } from "../rag/chunker.js";
import { embedTexts, embeddingModelName } from "../llm/embeddings.js";
import { callLlm } from "../llm/callLlm.js";
import { topicMapPrompt, TOPIC_MAP_VERSION, proposeNodePrompt, PROPOSE_NODE_VERSION } from "../llm/prompts/map.js";
import { kmeans } from "./kmeans.js";
import { extractToMarkdown, type SourceKind } from "./parse.js";
import fs from "node:fs";
import path from "node:path";
import { sourcesDir } from "../env.js";

const MAX_CHUNKS_PER_SOURCE = 5000;
const MAP_CONFIDENCE_KEEP = 0.35;

const MapResult = z.object({
  mappings: z.array(z.object({ topicId: z.string(), confidence: z.number().min(0).max(1) })),
});

const ProposeResult = z.object({
  name: z.string(),
  description: z.string(),
  parentTrack: z.string(),
});

async function setStatus(sourceId: string, status: typeof sources.$inferSelect.status, error?: string) {
  await db
    .update(sources)
    .set({ status, errorMessage: error ?? null, updatedAt: new Date() })
    .where(eq(sources.id, sourceId));
}

export async function stepParse(sourceId: string): Promise<void> {
  const [src] = await db.select().from(sources).where(eq(sources.id, sourceId));
  if (!src) throw new Error(`source ${sourceId} not found`);
  const markdown = await extractToMarkdown(src.kind as SourceKind, src.filePath!);
  const mdPath = path.join(sourcesDir, sourceId, "extracted.md");
  fs.mkdirSync(path.dirname(mdPath), { recursive: true });
  fs.writeFileSync(mdPath, markdown, "utf8");
  await db
    .update(sources)
    .set({ markdownPath: mdPath, status: "chunking", updatedAt: new Date() })
    .where(eq(sources.id, sourceId));
}

export async function stepChunk(sourceId: string): Promise<void> {
  const [src] = await db.select().from(sources).where(eq(sources.id, sourceId));
  if (!src?.markdownPath) throw new Error("no markdown to chunk");
  const md = fs.readFileSync(src.markdownPath, "utf8");
  const parts = chunkMarkdown(md);
  if (parts.length > MAX_CHUNKS_PER_SOURCE) {
    await setStatus(sourceId, "failed", `Source produces ${parts.length} chunks (cap ${MAX_CHUNKS_PER_SOURCE}). Split it and re-upload.`);
    throw new Error("chunk cap exceeded");
  }
  await db.delete(chunks).where(eq(chunks.sourceId, sourceId)); // resumable: idempotent
  for (let i = 0; i < parts.length; i += 500) {
    await db.insert(chunks).values(
      parts.slice(i, i + 500).map((c, j) => ({
        sourceId,
        ordinal: i + j,
        content: c.content,
        headingPath: c.headingPath,
        pageNumber: c.pageNumber,
        charStart: c.charStart,
        charEnd: c.charEnd,
        tokenCount: c.tokenCount,
      })),
    );
  }
  await setStatus(sourceId, "embedding");
}

export async function stepEmbed(sourceId: string): Promise<void> {
  const rows = await db
    .select({ id: chunks.id, content: chunks.content, headingPath: chunks.headingPath })
    .from(chunks)
    .where(eq(chunks.sourceId, sourceId))
    .orderBy(chunks.ordinal);
  const texts = rows.map((r) => `${(r.headingPath ?? []).join(" > ")}\n${r.content}`);
  const vecs = await embedTexts(texts);
  for (let i = 0; i < rows.length; i++) {
    await db.execute(
      sql`update chunks set embedding = ${`[${vecs[i]!.join(",")}]`}::vector where id = ${rows[i]!.id}`,
    );
  }
  await db
    .update(sources)
    .set({ embeddingModel: embeddingModelName(), status: "mapping", updatedAt: new Date() })
    .where(eq(sources.id, sourceId));
}

export async function stepMapTopics(sourceId: string): Promise<void> {
  const [src] = await db.select().from(sources).where(eq(sources.id, sourceId));
  if (!src) throw new Error("source gone");
  const subtopics = await db.select().from(topics).where(eq(topics.level, "subtopic"));
  const taxonomyLines = subtopics.map((t) => `${t.id} | ${t.name} | ${t.description}`).join("\n");
  const validIds = new Set(subtopics.map((t) => t.id));

  const rows = await db
    .select({ id: chunks.id, content: chunks.content, headingPath: chunks.headingPath })
    .from(chunks)
    .where(eq(chunks.sourceId, sourceId))
    .orderBy(chunks.ordinal);

  const CONCURRENCY = 4;
  for (let i = 0; i < rows.length; i += CONCURRENCY) {
    await Promise.all(
      rows.slice(i, i + CONCURRENCY).map(async (chunk) => {
        const existing = await db
          .select({ chunkId: chunkTopics.chunkId })
          .from(chunkTopics)
          .where(eq(chunkTopics.chunkId, chunk.id))
          .limit(1);
        if (existing.length > 0) return; // resumable
        const prompt = topicMapPrompt({
          taxonomyLines,
          sourceTitle: src.title,
          headingPath: (chunk.headingPath ?? []).join(" > "),
          chunkContent: chunk.content,
        });
        try {
          const { data } = await callLlm({
            purpose: "topic_map",
            userId: src.userId,
            promptVersion: TOPIC_MAP_VERSION,
            system: prompt.system,
            user: prompt.user,
            schema: MapResult,
            inputSummary: { sourceId, chunkId: chunk.id },
            maxTokens: 500,
            temperature: 0,
          });
          const keep = data.mappings.filter(
            (m) => m.confidence >= MAP_CONFIDENCE_KEEP && validIds.has(m.topicId),
          );
          if (keep.length > 0) {
            await db
              .insert(chunkTopics)
              .values(keep.slice(0, 3).map((m) => ({ chunkId: chunk.id, topicId: m.topicId, confidence: m.confidence })))
              .onConflictDoNothing();
          }
        } catch (err) {
          // budget or invalid_json: leave chunk unmapped, continue pipeline
          if ((err as Error).name === "BudgetExceededError") throw err;
        }
      }),
    );
  }
}

export async function stepProposeNodes(sourceId: string): Promise<void> {
  const [src] = await db.select().from(sources).where(eq(sources.id, sourceId));
  if (!src) throw new Error("source gone");

  const unmapped = (
    await db.execute(sql`
      select c.id, c.content, c.embedding::text as emb
      from chunks c
      where c.source_id = ${sourceId}
        and c.embedding is not null
        and not exists (select 1 from chunk_topics ct where ct.chunk_id = c.id)
      order by c.ordinal
    `)
  ).rows as { id: string; content: string; emb: string }[];

  if (unmapped.length >= 5) {
    const vectors = unmapped.map((r) => JSON.parse(r.emb) as number[]);
    const k = Math.ceil(unmapped.length / 12);
    const assign = kmeans(vectors, k);
    const clusters = new Map<number, { id: string; content: string }[]>();
    unmapped.forEach((r, i) => {
      const c = assign[i]!;
      if (!clusters.has(c)) clusters.set(c, []);
      clusters.get(c)!.push({ id: r.id, content: r.content });
    });

    const tracks = await db.select().from(topics).where(eq(topics.level, "track"));
    const trackLines = tracks.map((t) => `${t.id} | ${t.name}`).join(", ");
    const trackIds = new Set(tracks.map((t) => t.id));

    for (const members of clusters.values()) {
      if (members.length < 5) continue;
      try {
        const prompt = proposeNodePrompt({
          trackLines,
          sampleChunks: members.slice(0, 4).map((m) => m.content),
        });
        const { data } = await callLlm({
          purpose: "propose_node",
          userId: src.userId,
          promptVersion: PROPOSE_NODE_VERSION,
          system: prompt.system,
          user: prompt.user,
          schema: ProposeResult,
          inputSummary: { sourceId, clusterSize: members.length },
          maxTokens: 400,
          temperature: 0.3,
        });
        await db.insert(nodeProposals).values({
          sourceId,
          proposedName: data.name,
          proposedDesc: data.description,
          parentTrack: trackIds.has(data.parentTrack) ? data.parentTrack : tracks[0]!.id,
          chunkIds: members.map((m) => m.id),
        });
      } catch {
        // proposal failure is non-fatal
      }
    }
  }
  await setStatus(sourceId, "ready");
}

/** Run the whole chain (used by the pg-boss worker; each step persists status). */
export async function runIngestPipeline(sourceId: string): Promise<void> {
  const [src] = await db.select().from(sources).where(eq(sources.id, sourceId));
  if (!src) return;
  try {
    if (src.status === "parsing") await stepParse(sourceId);
    const [s2] = await db.select().from(sources).where(eq(sources.id, sourceId));
    if (s2?.status === "chunking") await stepChunk(sourceId);
    const [s3] = await db.select().from(sources).where(eq(sources.id, sourceId));
    if (s3?.status === "embedding") await stepEmbed(sourceId);
    const [s4] = await db.select().from(sources).where(eq(sources.id, sourceId));
    if (s4?.status === "mapping") {
      await stepMapTopics(sourceId);
      await stepProposeNodes(sourceId);
    }
  } catch (err) {
    const msg = (err as Error).message ?? "ingestion failed";
    const [cur] = await db.select().from(sources).where(eq(sources.id, sourceId));
    if (cur && cur.status !== "failed") await setStatus(sourceId, "failed", msg);
    throw err;
  }
}

/** Progress descriptor for the status endpoint. */
export async function ingestProgress(sourceId: string) {
  const [src] = await db.select().from(sources).where(eq(sources.id, sourceId));
  if (!src) return null;
  const stepOrder = ["parsing", "chunking", "embedding", "mapping", "ready", "failed"];
  const total = (
    await db.execute(sql`select count(*)::int as c from chunks where source_id = ${sourceId}`)
  ).rows[0] as { c: number };
  const mapped = (
    await db.execute(sql`
      select count(distinct ct.chunk_id)::int as c
      from chunk_topics ct join chunks c on c.id = ct.chunk_id
      where c.source_id = ${sourceId}
    `)
  ).rows[0] as { c: number };
  return {
    status: src.status,
    error: src.errorMessage ?? undefined,
    progress: {
      step: stepOrder.indexOf(src.status),
      done: src.status === "mapping" ? mapped.c : total.c,
      total: total.c,
    },
  };
}
