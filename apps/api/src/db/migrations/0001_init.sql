create extension if not exists vector;

-- ============ auth ============
create table if not exists users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique,
  password_hash text not null,
  display_name  text not null,
  is_owner      boolean not null default false,
  settings      jsonb not null default '{}',
  created_at    timestamptz not null default now()
);

create table if not exists invites (
  code       text primary key,
  created_by uuid not null references users(id),
  used_by    uuid references users(id),
  created_at timestamptz not null default now()
);

create table if not exists sessions_auth (
  id         text primary key,
  user_id    uuid not null references users(id),
  expires_at timestamptz not null
);

-- ============ taxonomy ============
create table if not exists topics (
  id                  text primary key,
  parent_id           text references topics(id) on delete restrict,
  name                text not null,
  description         text not null,
  level               text not null check (level in ('track','topic','subtopic')),
  mid_expectation     text,
  senior_expectation  text,
  production_modality text check (production_modality in
                        ('system_design','behavioral','code_review')),
  builtin             boolean not null default true,
  created_by          uuid references users(id) on delete set null,
  created_at          timestamptz not null default now()
);

-- ============ sources & chunks ============
create table if not exists sources (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references users(id) on delete cascade,
  title         text not null,
  kind          text not null check (kind in ('pdf','epub','docx','md','txt','url')),
  origin_url    text,
  file_path     text,
  markdown_path text,
  status        text not null default 'parsing' check (status in
                  ('parsing','chunking','embedding','mapping','ready','failed')),
  error_message text,
  embedding_model text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists chunks (
  id           uuid primary key default gen_random_uuid(),
  source_id    uuid not null references sources(id) on delete cascade,
  ordinal      int not null,
  content      text not null,
  heading_path text[] not null default '{}',
  page_number  int,
  char_start   int not null,
  char_end     int not null,
  token_count  int not null,
  embedding    vector(1024),
  unique (source_id, ordinal)
);
create index if not exists chunks_embedding_idx on chunks
  using hnsw (embedding vector_cosine_ops);

create table if not exists chunk_topics (
  chunk_id   uuid not null references chunks(id) on delete cascade,
  topic_id   text not null references topics(id) on delete cascade,
  confidence real not null,
  primary key (chunk_id, topic_id)
);

create table if not exists node_proposals (
  id            uuid primary key default gen_random_uuid(),
  source_id     uuid not null references sources(id) on delete cascade,
  proposed_name text not null,
  proposed_desc text not null,
  parent_track  text not null references topics(id),
  chunk_ids     uuid[] not null,
  status        text not null default 'pending'
                check (status in ('pending','accepted','dismissed')),
  created_at    timestamptz not null default now()
);

-- ============ items (question bank) ============
create table if not exists items (
  id              uuid primary key default gen_random_uuid(),
  topic_id        text not null references topics(id) on delete cascade,
  modality        text not null check (modality in
                    ('mcq','recall','code_reading_mcq','code_reading_recall',
                     'system_design','behavioral','code_review')),
  tier            text not null check (tier in ('recognition','recall','production')),
  difficulty      int not null check (difficulty between 1 and 3),
  payload         jsonb not null,
  source_chunk_ids uuid[] not null default '{}',
  stem_embedding  vector(1024),
  status          text not null default 'active'
                  check (status in ('active','retired')),
  version         int not null default 1,
  generation_call_id uuid,
  created_at      timestamptz not null default now()
);
create index if not exists items_bank_idx on items (topic_id, modality, status);

-- ============ memory & mastery ============
create table if not exists item_memory (
  user_id       uuid not null references users(id) on delete cascade,
  item_id       uuid not null references items(id) on delete cascade,
  stability     real not null,
  difficulty    real not null,
  last_review   timestamptz not null,
  due_at        timestamptz not null,
  reps          int not null default 0,
  lapses        int not null default 0,
  primary key (user_id, item_id)
);
create index if not exists item_memory_due_idx on item_memory (user_id, due_at);

create table if not exists mastery_states (
  user_id        uuid not null references users(id) on delete cascade,
  topic_id       text not null references topics(id) on delete cascade,
  tier           text not null default 'unseen' check (tier in
                   ('unseen','recognition','recall','production','proficient','decaying')),
  mastery_score  real not null default 0,
  recognition_correct_streak int not null default 0,
  recall_correct_count       int not null default 0,
  recall_window  jsonb not null default '[]',
  production_scores jsonb not null default '[]',
  updated_at     timestamptz not null default now(),
  primary key (user_id, topic_id)
);

-- ============ sessions & attempts ============
create table if not exists study_sessions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users(id) on delete cascade,
  kind       text not null default 'study' check (kind in ('study','simulator')),
  template_id uuid,
  status     text not null default 'active'
             check (status in ('active','completed','abandoned')),
  planned_item_ids uuid[] not null,
  started_at timestamptz not null default now(),
  ended_at   timestamptz
);

create table if not exists attempts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users(id) on delete cascade,
  item_id      uuid not null references items(id) on delete cascade,
  session_id   uuid references study_sessions(id) on delete set null,
  context      text not null default 'study' check (context in ('study','simulator')),
  response     jsonb not null,
  confidence   text check (confidence in ('guess','unsure','confident')),
  self_grade   text check (self_grade in ('forgot','partial','got_it')),
  grade        real not null,
  feedback     jsonb,
  grading_call_id uuid,
  elapsed_ms   int,
  created_at   timestamptz not null default now()
);
create index if not exists attempts_user_item_idx on attempts (user_id, item_id, created_at);

-- ============ simulator ============
create table if not exists loop_templates (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid references users(id) on delete cascade,
  name     text not null,
  blocks   jsonb not null,
  builtin  boolean not null default false
);

create table if not exists loop_debriefs (
  session_id uuid primary key references study_sessions(id) on delete cascade,
  summary    jsonb not null,
  created_at timestamptz not null default now()
);

-- ============ llm audit ============
create table if not exists llm_calls (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references users(id) on delete set null,
  purpose       text not null,
  tier          text not null check (tier in ('fast','strong')),
  model         text not null,
  prompt_template_version text not null,
  input_summary jsonb not null,
  request_tokens  int,
  response_tokens int,
  cost_usd      numeric(10,6),
  latency_ms    int,
  status        text not null check (status in ('ok','error','invalid_json','over_budget')),
  raw_response_path text,
  created_at    timestamptz not null default now()
);
create index if not exists llm_calls_cost_idx on llm_calls (user_id, created_at);
