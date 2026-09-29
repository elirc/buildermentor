import { sql } from "drizzle-orm";
import { db } from "../db/client.js";
import { embedTexts, embeddingModelName } from "../llm/embeddings.js";
import { ApiError } from "../lib/errors.js";

export interface RetrievedChunk {
  chunkId: string;
  sourceId: string;
  sourceTitle: string;
  content: string;
  headingPath: string[];
  pageNumber: number | null;
  charStart: number;
  similarity: number;
}

export interface RetrieveOpts {
  userId: string;
  topicId?: string;
  limit: number;
  minSim?: number;
}

export type RetrievalRow = {
  chunk_id: string;
  source_id: string;
  source_title: string;
  content: string;
  heading_path: string[];
  page_number: number | null;
  char_start: number;
  similarity: number;
  topic_hit: boolean;
};

export interface RetrievalDeps {
  embed: (texts: string[]) => Promise<number[][]>;
  modelName: () => string;
  query: (vectorLiteral: string, model: string, opts: RetrieveOpts) => Promise<RetrievalRow[]>;
}

export function rankRetrievedRows(rows: RetrievalRow[], opts: RetrieveOpts): RetrievedChunk[] {
  const minSim = opts.minSim ?? 0.55;
  return rows
    .map((row) => ({
      chunkId: row.chunk_id,
      sourceId: row.source_id,
      sourceTitle: row.source_title,
      content: row.content,
      headingPath: row.heading_path ?? [],
      pageNumber: row.page_number,
      charStart: row.char_start,
      similarity: Number(row.similarity) + (opts.topicId && row.topic_hit ? 0.05 : 0),
    }))
    .filter((row) => row.similarity >= minSim)
    .sort((a, b) => b.similarity - a.similarity || a.chunkId.localeCompare(b.chunkId))
    .slice(0, opts.limit);
}

export async function retrieveWithDeps(
  query: string,
  opts: RetrieveOpts,
  deps: RetrievalDeps,
): Promise<RetrievedChunk[]> {
  try {
    const [qvec] = await deps.embed([query]);
    if (!Array.isArray(qvec) || qvec.length === 0 || qvec.some((value) => !Number.isFinite(value))) {
      throw new Error("Embedding provider returned an invalid query vector");
    }
    const rows = await deps.query(`[${qvec.join(",")}]`, deps.modelName(), opts);
    return rankRetrievedRows(rows, opts);
  } catch {
    throw new ApiError(
      503,
      "retrieval_unavailable",
      "Grounded retrieval is temporarily unavailable. Try again later.",
    );
  }
}

/** §8.4: embed query, HNSW cosine top-12, filter minSim, topic boost, top limit. */
export async function retrieve(query: string, opts: RetrieveOpts): Promise<RetrievedChunk[]> {
  return retrieveWithDeps(query, opts, {
    embed: embedTexts,
    modelName: embeddingModelName,
    query: async (vectorLiteral, model, scopedOpts) => {
      const res = await db.execute<RetrievalRow>(sql`
        select c.id as chunk_id, c.source_id, s.title as source_title, c.content,
               c.heading_path, c.page_number, c.char_start,
               1 - (c.embedding <=> ${vectorLiteral}::vector) as similarity,
               exists (select 1 from chunk_topics ct
                       where ct.chunk_id = c.id and ct.topic_id = ${scopedOpts.topicId ?? ""}) as topic_hit
        from chunks c
        join sources s on s.id = c.source_id
        where s.user_id = ${scopedOpts.userId}
          and s.status = 'ready'
          and s.embedding_model = ${model}
          and c.embedding is not null
        order by c.embedding <=> ${vectorLiteral}::vector, c.id
        limit 12
      `);
      return res.rows;
    },
  });
}
