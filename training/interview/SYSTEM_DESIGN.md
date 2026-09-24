# System design: take ShipShape from 1 owner to a 5,000-learner study platform

**Prompt (interviewer reads aloud).** "You built ShipShape for yourself: one Fastify process with pg-boss workers in-process, one Postgres with pgvector, Anthropic and Voyage behind a `callLlm` gateway, a global item bank, and a per-user daily LLM budget. A bootcamp wants to license it for 5,000 learners (about 800 daily active, with peaks at 7–10 p.m. local time across two regions), each uploading ~20 sources. Their compliance team says uploads are personal data. Walk me through what changes."

**Numbers to derive (the candidate should estimate them, not be handed them)**
- Chunks: 5,000 × 20 sources × ~300 chunks ≈ **30M vectors** × 1,024 dims × 4 B ≈ 120 GB of raw vectors, before HNSW overhead.
- Ingest LLM cost: `topic_map` is one call per chunk. 30M × ~1.2k input tokens (the taxonomy is in every prompt!) is the dominant cost. What do you change?
- Grading at peak: 800 DAU × ~5 LLM-graded answers per evening, concentrated in 3 h, ≈ 0.4 calls/s average and maybe 3/s peak. Rate limits per provider tier.
- Budget: is the $3/day per user default affordable at 5,000 users? Who pays?

**Areas the candidate must cover**
1. **Split the process:** API vs workers, and separate worker pools per queue (ingest is bursty and slow; grading is latency-sensitive). pg-boss vs a dedicated queue at this scale.
2. **Vector storage and retrieval:** post-filtered HNSW breaks at 30M rows with a per-user filter (see review finding 8). Options: partition by user or tenant, per-tenant indexes, or a dedicated vector store. The eval (M1) is how you choose.
3. **Tenancy and isolation:** a bootcamp org → cohort → learner hierarchy. Item banks per org, with curated shared items. Row-level security or query-layer scoping. Uploads never leave the learner's scope by default (S3).
4. **LLM platform:** a provider gateway with per-org quotas, reserve/settle budgets (M3), fallback and a circuit breaker (S2), prompt versions and eval-gated releases (S1), and prompt caching of the taxonomy prefix for `topic_map`.
5. **Data protection:** raw LLM logs (`data/llm/`) become a liability. Retention, encryption, deletion on source delete (the right to erasure), and the provider's data-processing terms. Region pinning for the two regions.
6. **Observability:** per-purpose RED and cost per learner, plus quality signals (invalid_json rate, grader disagreement, retrieval result-count histograms).

**Follow-up pressure points**
- "Your `topic_map` prompt includes all ~135 subtopics for every chunk. At 30M chunks, what does that cost, and what would you do instead?" (Expect: embed-then-shortlist candidate topics, caching, batching several chunks per call, or a cheaper classifier with an LLM only for low-confidence cases.)
- "Two regions: where does the vector index live, and what does a learner in region B pay in latency on every wrong answer (the citation path)?"
- "A learner deletes a source. List every place its text or derived data lives." (chunks, chunk_topics, items grounded on it, `items.payload` text, raw LLM logs, backups, the provider's retention)
- "Grading latency p95 is 9 s at peak. Where is the time going, and what would you trade?"
- "The bootcamp wants instructors to see learners' mastery. What changes in your authz model, and which existing routes leak across users today?"

**Scoring rubric (for the interviewer).** Strong: derives the numbers, identifies `topic_map` cost and filtered-ANN as the two scaling cliffs, and makes isolation the default. Mid: splits processes and adds caching, but treats the LLM as an infinitely scalable black box. Weak: "add Kubernetes and a vector DB" without numbers.
