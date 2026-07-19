// CLI: re-embed all chunks whose source's recorded embedding model differs
// from the configured one (§8.3). Usage: pnpm --filter @shipshape/api reembed
import { eq, ne, sql, isNull, or } from "drizzle-orm";
import { db, pool } from "../db/client.js";
import { chunks, sources } from "../db/schema.js";
import { embedTexts, embeddingModelName } from "../llm/embeddings.js";

async function main() {
  const model = embeddingModelName();
  const stale = await db
    .select()
    .from(sources)
    .where(or(ne(sources.embeddingModel, model), isNull(sources.embeddingModel)));
  console.log(`${stale.length} source(s) need re-embedding to ${model}`);
  for (const src of stale) {
    const rows = await db
      .select({ id: chunks.id, content: chunks.content, headingPath: chunks.headingPath })
      .from(chunks)
      .where(eq(chunks.sourceId, src.id))
      .orderBy(chunks.ordinal);
    const vecs = await embedTexts(rows.map((r) => `${(r.headingPath ?? []).join(" > ")}\n${r.content}`));
    for (let i = 0; i < rows.length; i++) {
      await db.execute(
        sql`update chunks set embedding = ${`[${vecs[i]!.join(",")}]`}::vector where id = ${rows[i]!.id}`,
      );
    }
    await db.update(sources).set({ embeddingModel: model }).where(eq(sources.id, src.id));
    console.log(`re-embedded ${src.title} (${rows.length} chunks)`);
  }
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
