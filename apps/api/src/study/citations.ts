import { inArray, eq } from "drizzle-orm";
import type { Citation } from "@shipshape/shared";
import { db } from "../db/client.js";
import { chunks, sources } from "../db/schema.js";
import { retrieve } from "../rag/retrieve.js";
import { highlightRanges } from "../rag/highlight.js";

const SNIPPET_LEN = 700;

/** §4.5: direct provenance chunks, else "possibly related" retrieval fallback. */
export async function citationsForItem(
  userId: string,
  sourceChunkIds: string[],
  queryText: string,
  explanation: string,
): Promise<Citation[]> {
  const out: Citation[] = [];

  if (sourceChunkIds.length > 0) {
    const rows = await db
      .select({
        chunk: chunks,
        sourceTitle: sources.title,
        sourceUserId: sources.userId,
      })
      .from(chunks)
      .innerJoin(sources, eq(chunks.sourceId, sources.id))
      .where(inArray(chunks.id, sourceChunkIds));
    for (const r of rows) {
      if (r.sourceUserId !== userId) continue;
      const snippet = r.chunk.content.slice(0, SNIPPET_LEN);
      const hl = await highlightRanges(r.chunk.id, snippet, explanation || queryText);
      out.push({
        sourceId: r.chunk.sourceId,
        sourceTitle: r.sourceTitle,
        chunkId: r.chunk.id,
        headingPath: r.chunk.headingPath ?? [],
        pageNumber: r.chunk.pageNumber,
        snippet,
        highlightRanges: hl,
        charStart: r.chunk.charStart,
        related: false,
      });
    }
    if (out.length > 0) return out;
  }

  // fallback: retrieval over the user's library
  const hits = await retrieve(queryText, { userId, limit: 2, minSim: 0.55 });
  for (const h of hits) {
    const snippet = h.content.slice(0, SNIPPET_LEN);
    const hl = await highlightRanges(h.chunkId, snippet, explanation || queryText);
    out.push({
      sourceId: h.sourceId,
      sourceTitle: h.sourceTitle,
      chunkId: h.chunkId,
      headingPath: h.headingPath,
      pageNumber: h.pageNumber,
      snippet,
      highlightRanges: hl,
      charStart: h.charStart,
      related: true,
    });
  }
  return out;
}
