import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { SeedTaxonomy } from "@shipshape/shared";
import { db, pool } from "./client.js";
import { topics, loopTemplates } from "./schema.js";

const here = path.dirname(fileURLToPath(import.meta.url));

export const BUILTIN_TEMPLATES = [
  {
    name: "mid-loop",
    blocks: [
      { modality: "code_reading_mcq", minutes: 10, itemCount: 6, difficulty: 2, topicFilter: null },
      { modality: "system_design", minutes: 25, itemCount: 1, difficulty: 2, topicFilter: null },
      { modality: "behavioral", minutes: 10, itemCount: 2, difficulty: 2, topicFilter: null },
    ],
  },
  {
    name: "senior-loop",
    blocks: [
      { modality: "system_design", minutes: 35, itemCount: 1, difficulty: 3, topicFilter: null },
      { modality: "code_review", minutes: 15, itemCount: 1, difficulty: 3, topicFilter: null },
      {
        modality: "behavioral", minutes: 15, itemCount: 3, difficulty: 3,
        topicFilter: ["beh.conflict.technical-disagreement", "beh.leveling.scope-framing"],
      },
    ],
  },
  {
    name: "screen",
    blocks: [
      { modality: "code_reading_mcq", minutes: 20, itemCount: 10, difficulty: 2, topicFilter: null },
    ],
  },
];

export async function seed() {
  const raw = fs.readFileSync(
    path.resolve(here, "../../../../packages/shared/seed/taxonomy.json"),
    "utf8",
  );
  const nodes = SeedTaxonomy.parse(JSON.parse(raw));

  // parents before children: tracks, topics, subtopics
  const order = { track: 0, topic: 1, subtopic: 2 } as const;
  const sorted = [...nodes].sort((a, b) => order[a.level] - order[b.level]);
  for (const n of sorted) {
    await db
      .insert(topics)
      .values({
        id: n.id,
        parentId: n.parentId,
        name: n.name,
        description: n.description,
        level: n.level,
        midExpectation: n.midExpectation,
        seniorExpectation: n.seniorExpectation,
        productionModality: n.productionModality,
        builtin: true,
      })
      .onConflictDoUpdate({
        target: topics.id,
        set: {
          name: n.name,
          description: n.description,
          midExpectation: n.midExpectation,
          seniorExpectation: n.seniorExpectation,
          productionModality: n.productionModality,
        },
      });
  }

  for (const t of BUILTIN_TEMPLATES) {
    const existing = await db.execute(
      sql`select id from loop_templates where builtin = true and name = ${t.name}`,
    );
    if (existing.rows.length === 0) {
      await db.insert(loopTemplates).values({
        userId: null,
        name: t.name,
        blocks: t.blocks,
        builtin: true,
      });
    }
  }

  const count = await db.execute(sql`select count(*)::int as c from topics`);
  console.log(`seeded taxonomy: ${(count.rows[0] as { c: number }).c} topics`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  seed()
    .then(async () => {
      await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error(err);
      await pool.end();
      process.exit(1);
    });
}
