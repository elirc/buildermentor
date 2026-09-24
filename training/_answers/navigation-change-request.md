# Reference placement: "Why was this question generated?" + per-learner report

## 1. Placement
- **API:** `apps/api/src/routes/items.ts`, which already hosts item routes (`/api/topics/:id/items`, `/api/items/:id/retire`). Add:
  - `GET /api/items/:id/provenance`
  - `POST /api/items/:id/report`
- **Service:** a new `apps/api/src/items/provenance.ts` (`getProvenance(userId, itemId)`, `reportItem(userId, itemId, reason)`). This keeps SQL out of the route, like `study/citations.ts`.
- **Web:** a `WhyThisQuestion` component in `apps/web/src/components/` (next to `Citations.tsx`, whose snippet and highlight rendering it reuses). Mount it in `pages/Study.tsx` and `pages/SimRunner.tsx`. Add the fetchers to `apps/web/src/api.ts`, with TanStack Query key `["item-provenance", itemId]`.
- **Shared types:** a `Provenance` Zod schema in `packages/shared/src/api-types.ts`.

## 2. Data
Existing joins:
- `items.generation_call_id → llm_calls(id)` gives `prompt_template_version`, `created_at` and `model`.
- `items.source_chunk_ids → chunks → sources(user_id, title, status)`.

New migration `apps/api/src/db/migrations/0002_item_reports.sql` (additive):
```sql
create table item_reports (
  user_id uuid not null references users(id) on delete cascade,
  item_id uuid not null references items(id) on delete cascade,
  reason text not null check (length(reason) <= 500),
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
```
"Retire for that learner" means exclude the item in `composer.ts` `unattemptedItems` and simulator `pickBlockItems` (`not exists (select 1 from item_reports r where r.user_id = $me and r.item_id = items.id)`), and delete their `item_memory` row so due-scheduling stops. Don't touch `items.status`, which is global. Mirror the table in `db/schema.ts`.

## 3. Privacy
Only these fields cross the boundary: `promptVersion`, `generatedAt`, `model` (optional), and, **for chunks the viewer owns**, `sourceTitle`, `headingPath`, `pageNumber`, snippet and highlight. For chunks owned by someone else, return a count and `groundedOnOthersMaterial: true`. Never titles (a title can itself be sensitive, like "my-performance-review.pdf"). Reuse `citationsForItem`'s ownership rule (`r.sourceUserId !== userId → skip`, `study/citations.ts`). Better, extract that filter into a shared helper so both paths share one rule.

## 4. Tests (db mocked, provider not needed)
- Owned chunk → returns snippet and highlight.
- Other user's chunk → returns only the flag and count. **Assert that the response JSON doesn't contain the other source's title or content** (serialize the response and `not.toContain`). This is the leak test.
- Deleted source (empty `source_chunk_ids`) → "source removed".
- `generation_call_id` null → `promptVersion: null`.
- Report is idempotent (primary key, `onConflictDoNothing`), and the composer excludes reported items (unit test on the query builder or a mocked-db call assertion).

## 5. Failure modes
Deleted source: show "source removed", and check whether the item should be retired for everyone (owner decision). Missing llm_calls row: show unknown. **Do not read `data/llm/` raw logs** for this feature.

## 6. Not exposed
Not exposed:
- `llm_calls.input_summary` (contains `topicId` and counts only, but future purposes may include ids);
- the raw prompt and response from `raw_response_path`, which contain **the full grounding chunks, which may be another learner's text**, plus system prompts;
- the cost.

The raw log is the easiest thing to show and the most dangerous. It is the INC-004 leak in a new costume.

## Rubric
Chose `items.ts` + a service module: should · additive migration + per-learner exclusion (not global retire): **must** · reused the ownership rule and wrote a leak test: **must** · refused raw-log exposure with a reason: **must**.
