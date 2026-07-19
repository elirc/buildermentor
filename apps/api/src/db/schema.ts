import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uuid,
  vector,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const DIM = Number(process.env.EMBEDDING_DIM ?? 1024);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  displayName: text("display_name").notNull(),
  isOwner: boolean("is_owner").notNull().default(false),
  settings: jsonb("settings").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const invites = pgTable("invites", {
  code: text("code").primaryKey(),
  createdBy: uuid("created_by").notNull().references(() => users.id),
  usedBy: uuid("used_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessionsAuth = pgTable("sessions_auth", {
  id: text("id").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const topics = pgTable("topics", {
  id: text("id").primaryKey(),
  parentId: text("parent_id"),
  name: text("name").notNull(),
  description: text("description").notNull(),
  level: text("level", { enum: ["track", "topic", "subtopic"] }).notNull(),
  midExpectation: text("mid_expectation"),
  seniorExpectation: text("senior_expectation"),
  productionModality: text("production_modality", {
    enum: ["system_design", "behavioral", "code_review"],
  }),
  builtin: boolean("builtin").notNull().default(true),
  createdBy: uuid("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sources = pgTable("sources", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  kind: text("kind", { enum: ["pdf", "epub", "docx", "md", "txt", "url"] }).notNull(),
  originUrl: text("origin_url"),
  filePath: text("file_path"),
  markdownPath: text("markdown_path"),
  status: text("status", {
    enum: ["parsing", "chunking", "embedding", "mapping", "ready", "failed"],
  })
    .notNull()
    .default("parsing"),
  errorMessage: text("error_message"),
  embeddingModel: text("embedding_model"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const chunks = pgTable(
  "chunks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sourceId: uuid("source_id")
      .notNull()
      .references(() => sources.id, { onDelete: "cascade" }),
    ordinal: integer("ordinal").notNull(),
    content: text("content").notNull(),
    headingPath: text("heading_path").array().notNull().default([]),
    pageNumber: integer("page_number"),
    charStart: integer("char_start").notNull(),
    charEnd: integer("char_end").notNull(),
    tokenCount: integer("token_count").notNull(),
    embedding: vector("embedding", { dimensions: DIM }),
  },
  (t) => [uniqueIndex("chunks_source_ordinal_uq").on(t.sourceId, t.ordinal)],
);

export const chunkTopics = pgTable(
  "chunk_topics",
  {
    chunkId: uuid("chunk_id")
      .notNull()
      .references(() => chunks.id, { onDelete: "cascade" }),
    topicId: text("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    confidence: real("confidence").notNull(),
  },
  (t) => [primaryKey({ columns: [t.chunkId, t.topicId] })],
);

export const nodeProposals = pgTable("node_proposals", {
  id: uuid("id").primaryKey().defaultRandom(),
  sourceId: uuid("source_id")
    .notNull()
    .references(() => sources.id, { onDelete: "cascade" }),
  proposedName: text("proposed_name").notNull(),
  proposedDesc: text("proposed_desc").notNull(),
  parentTrack: text("parent_track").notNull(),
  chunkIds: uuid("chunk_ids").array().notNull(),
  status: text("status", { enum: ["pending", "accepted", "dismissed"] })
    .notNull()
    .default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const items = pgTable(
  "items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    topicId: text("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    modality: text("modality", {
      enum: [
        "mcq",
        "recall",
        "code_reading_mcq",
        "code_reading_recall",
        "system_design",
        "behavioral",
        "code_review",
      ],
    }).notNull(),
    tier: text("tier", { enum: ["recognition", "recall", "production"] }).notNull(),
    difficulty: integer("difficulty").notNull(),
    payload: jsonb("payload").notNull(),
    sourceChunkIds: uuid("source_chunk_ids").array().notNull().default([]),
    stemEmbedding: vector("stem_embedding", { dimensions: DIM }),
    status: text("status", { enum: ["active", "retired"] }).notNull().default("active"),
    version: integer("version").notNull().default(1),
    generationCallId: uuid("generation_call_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("items_bank_idx2").on(t.topicId, t.modality, t.status)],
);

export const itemMemory = pgTable(
  "item_memory",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    stability: real("stability").notNull(),
    difficulty: real("difficulty").notNull(),
    lastReview: timestamp("last_review", { withTimezone: true }).notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    reps: integer("reps").notNull().default(0),
    lapses: integer("lapses").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.itemId] })],
);

export const masteryStates = pgTable(
  "mastery_states",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    topicId: text("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    tier: text("tier", {
      enum: ["unseen", "recognition", "recall", "production", "proficient", "decaying"],
    })
      .notNull()
      .default("unseen"),
    masteryScore: real("mastery_score").notNull().default(0),
    recognitionCorrectStreak: integer("recognition_correct_streak").notNull().default(0),
    recallCorrectCount: integer("recall_correct_count").notNull().default(0),
    recallWindow: jsonb("recall_window").notNull().default([]),
    productionScores: jsonb("production_scores").notNull().default([]),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.topicId] })],
);

export const studySessions = pgTable("study_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["study", "simulator"] }).notNull().default("study"),
  templateId: uuid("template_id"),
  status: text("status", { enum: ["active", "completed", "abandoned"] })
    .notNull()
    .default("active"),
  plannedItemIds: uuid("planned_item_ids").array().notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  endedAt: timestamp("ended_at", { withTimezone: true }),
});

export const attempts = pgTable(
  "attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id").references(() => studySessions.id, {
      onDelete: "set null",
    }),
    context: text("context", { enum: ["study", "simulator"] }).notNull().default("study"),
    response: jsonb("response").notNull(),
    confidence: text("confidence", { enum: ["guess", "unsure", "confident"] }),
    selfGrade: text("self_grade", { enum: ["forgot", "partial", "got_it"] }),
    grade: real("grade").notNull(),
    feedback: jsonb("feedback"),
    gradingCallId: uuid("grading_call_id"),
    elapsedMs: integer("elapsed_ms"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("attempts_user_item_idx2").on(t.userId, t.itemId, t.createdAt)],
);

export const loopTemplates = pgTable("loop_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  blocks: jsonb("blocks").notNull(),
  builtin: boolean("builtin").notNull().default(false),
});

export const loopDebriefs = pgTable("loop_debriefs", {
  sessionId: uuid("session_id")
    .primaryKey()
    .references(() => studySessions.id, { onDelete: "cascade" }),
  summary: jsonb("summary").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const llmCalls = pgTable(
  "llm_calls",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id"),
    purpose: text("purpose").notNull(),
    tier: text("tier", { enum: ["fast", "strong"] }).notNull(),
    model: text("model").notNull(),
    promptTemplateVersion: text("prompt_template_version").notNull(),
    inputSummary: jsonb("input_summary").notNull(),
    requestTokens: integer("request_tokens"),
    responseTokens: integer("response_tokens"),
    costUsd: numeric("cost_usd", { precision: 10, scale: 6 }),
    latencyMs: integer("latency_ms"),
    status: text("status", {
      enum: ["ok", "error", "invalid_json", "over_budget"],
    }).notNull(),
    rawResponsePath: text("raw_response_path"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("llm_calls_cost_idx2").on(t.userId, t.createdAt)],
);
