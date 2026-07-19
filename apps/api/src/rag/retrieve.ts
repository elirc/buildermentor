import { sql } from "drizzle-orm";
import { db } from "../db/client.js";
import { embedTexts, embeddingModelName } from "../llm/embeddings.js";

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

/** §8.4: embed query, HNSW cosine top-12, filter minSim, topic boost, top limit. */
export async function retrieve(query: string, opts: RetrieveOpts): Promise<RetrievedChunk[]> {
  const [qvec] = await embedTexts([query]);
  if (!qvec) return [];
  const minSim = opts.minSim ?? 0.55;
  const vecLiteral = `[${qvec.join(",")}]`;
  const model = embeddingModelName();

  const res = await db.execute(sql`
    select c.id as chunk_id, c.source_id, s.title as source_title, c.content,
           c.heading_path, c.page_number, c.char_start,
           1 - (c.embedding <=> ${vecLiteral}::vector) as similarity,
           exists (select 1 from chunk_topics ct
                   where ct.chunk_id = c.id and ct.topic_id = ${opts.topicId ?? ""}) as topic_hit
    from chunks c
    join sources s on s.id = c.source_id
    where s.user_id = ${opts.userId}
      and s.status = 'ready'
      and s.embedding_model = ${model}
      and c.embedding is not null
    order by c.embedding <=> ${vecLiteral}::vector
    limit 12
  `);

  const rows = res.rows as {
    chunk_id: string;
    source_id: string;
    source_title: string;
    content: string;
    heading_path: string[];
    page_number: number | null;
    char_start: number;
    similarity: number;
    topic_hit: boolean;
  }[];

  return rows
    .map((r) => ({
      chunkId: r.chunk_id,
      sourceId: r.source_id,
      sourceTitle: r.source_title,
      content: r.content,
      headingPath: r.heading_path ?? [],
      pageNumber: r.page_number,
      charStart: r.char_start,
      similarity: Number(r.similarity) + (opts.topicId && r.topic_hit ? 0.05 : 0),
    }))
    .filter((r) => r.similarity >= minSim)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, opts.limit);
}
