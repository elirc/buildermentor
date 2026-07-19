import { Link, useParams } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { SessionSummary } from "@shipshape/shared";
import { api } from "../api.js";
import { TierChip } from "../components/charts.js";

export function SummaryPage() {
  const { sessionId } = useParams({ from: "/app/session/$sessionId/summary" });
  const { data } = useQuery({
    queryKey: ["summary", sessionId],
    queryFn: () => api.post<{ summary: SessionSummary }>(`/api/study-sessions/${sessionId}/complete`, {}),
    staleTime: Infinity,
  });

  if (!data) return <div className="p-8 text-sm text-neutral-500">Crunching numbers…</div>;
  const s = data.summary;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-xl font-semibold">Session complete</h1>

      <div className="card flex items-center gap-8">
        <div>
          <div className="text-3xl font-semibold">{Math.round(s.accuracy * 100)}%</div>
          <div className="text-sm text-neutral-500">accuracy</div>
        </div>
        <div>
          <div className="text-3xl font-semibold">{s.attempted}</div>
          <div className="text-sm text-neutral-500">items attempted</div>
        </div>
        {s.confidentWrongCount >= 2 && (
          <div className="ml-auto max-w-52 rounded-md bg-amber-50 p-2 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            {s.confidentWrongCount} confident-wrong answers — your mental model may be off where it feels strongest.
          </div>
        )}
      </div>

      <div className="card">
        <h2 className="mb-2 text-sm font-semibold text-neutral-500">By topic</h2>
        <div className="space-y-1.5 text-sm">
          {s.byTopic.map((t) => (
            <div key={t.topicId} className="flex items-center justify-between">
              <Link to="/topics/$topicId" params={{ topicId: t.topicId }} className="hover:underline">
                {t.topicName}
              </Link>
              <span className="tabular-nums text-neutral-500">
                {t.correct}/{t.attempted}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h2 className="mb-2 text-sm font-semibold text-neutral-500">Gate progress</h2>
        <div className="space-y-2 text-sm">
          {s.gates.map((g) => (
            <div key={g.topicId}>
              <div className="flex items-center gap-2">
                <span className="flex-1">{g.topicName}</span>
                <TierChip tier={g.currentTier} />
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                <div className="h-full bg-sky-500" style={{ width: `${Math.round(g.progress * 100)}%` }} />
              </div>
              <div className="mt-0.5 text-xs text-neutral-500">{g.detail}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        <Link to="/" className="btn-secondary">Back to dashboard</Link>
      </div>
    </div>
  );
}
