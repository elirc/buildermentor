import { useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { DashboardData, TaxonomyNodeWithMastery } from "@shipshape/shared";
import { api, ApiClientError } from "../api.js";
import { useMe } from "../components/Layout.js";
import { BarChart, MasteryBar, Sparkline, TierChip } from "../components/charts.js";

export function DashboardPage() {
  const me = useMe();
  const navigate = useNavigate();
  const [startErr, setStartErr] = useState("");
  const taxonomy = useQuery({
    queryKey: ["taxonomy"],
    queryFn: () => api.get<{ nodes: TaxonomyNodeWithMastery[] }>("/api/taxonomy"),
  });
  const dash = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api.get<DashboardData>("/api/dashboard"),
  });

  const startSession = useMutation({
    mutationFn: () => api.post<{ session: { id: string } }>("/api/study-sessions", {}),
    onSuccess: (d) => navigate({ to: "/study/$sessionId", params: { sessionId: d.session.id } }),
    onError: (e) => setStartErr(e instanceof ApiClientError ? e.message : "Could not start a session"),
  });

  const target = me.data?.user.settings.targetLevel === "senior" ? 0.85 : 0.65;
  const due = dash.data?.reviewLoad.dueToday ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Dashboard</h1>
          <p className="text-sm text-neutral-500">
            Targeting <b>{me.data?.user.settings.targetLevel}</b> level ·{" "}
            {due > 0 ? `${due} reviews due today` : "no reviews due — new material awaits"}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <button className="btn-primary" onClick={() => startSession.mutate()} disabled={startSession.isPending}>
            {startSession.isPending ? "Composing…" : `Start session${due ? ` (${due} due)` : ""}`}
          </button>
          {startErr && <div className="text-xs text-red-600">{startErr}</div>}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold text-neutral-500">Mastery map</h2>
          {taxonomy.data ? (
            <MasteryTree nodes={taxonomy.data.nodes} target={target} />
          ) : (
            <div className="text-sm text-neutral-400">Loading taxonomy…</div>
          )}
        </div>

        <div className="space-y-4">
          <div className="card">
            <h2 className="mb-2 text-sm font-semibold text-neutral-500">Review load (7 days)</h2>
            {dash.data && (
              <BarChart
                data={dash.data.reviewLoad.forecast.map((f) => ({
                  label: f.date.slice(8),
                  value: f.count,
                }))}
              />
            )}
          </div>

          <div className="card">
            <h2 className="mb-2 text-sm font-semibold text-neutral-500">Calibration</h2>
            {dash.data?.calibration.length ? (
              <div className="space-y-1.5 text-sm">
                {dash.data.calibration.map((c) => (
                  <div key={c.trackId} className="flex justify-between">
                    <span>{c.trackName}</span>
                    <span className={c.confidentWrongRate > 0.2 ? "text-red-600" : "text-neutral-500"}>
                      {Math.round(c.confidentWrongRate * 100)}% confident-wrong
                    </span>
                  </div>
                ))}
                {dash.data.worstCalibrated.length > 0 && (
                  <div className="mt-2 border-t border-neutral-200 pt-2 text-xs text-neutral-500 dark:border-neutral-800">
                    Overconfident in:{" "}
                    {dash.data.worstCalibrated.map((w) => w.topicName).join(", ")}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-sm text-neutral-400">Answer items with confidence ratings to see calibration.</div>
            )}
          </div>

          <div className="card">
            <h2 className="mb-2 text-sm font-semibold text-neutral-500">Coverage</h2>
            {dash.data && (
              <div className="space-y-1.5 text-sm">
                {dash.data.coverage.map((c) => (
                  <div key={c.trackId} className="flex items-center justify-between">
                    <span>{c.trackName}</span>
                    <span className="text-neutral-500">
                      {c.groundedSubtopics}/{c.totalSubtopics} grounded
                    </span>
                  </div>
                ))}
                <div className="mt-2 text-xs text-neutral-400">
                  <Link to="/library" className="underline">Upload sources</Link> to ground more topics in your own material.
                </div>
              </div>
            )}
          </div>

          <div className="card">
            <h2 className="mb-2 text-sm font-semibold text-neutral-500">Interview readiness</h2>
            {dash.data?.readiness.length ? (
              <div className="space-y-2 text-sm">
                {dash.data.readiness.map((r) => (
                  <div key={r.modality}>
                    <div className="mb-0.5 flex justify-between text-xs text-neutral-500">
                      <span>{r.modality.replace("_", " ")}</span>
                      <span>{r.trend.length ? `${Math.round((r.trend[r.trend.length - 1]?.score ?? 0) * 100)}%` : ""}</span>
                    </div>
                    <Sparkline values={r.trend.map((t) => t.score)} width={220} height={28} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-sm text-neutral-400">
                Run a <Link to="/simulator" className="underline">mock loop</Link> to see readiness trends.
              </div>
            )}
          </div>

          <div className="card">
            <h2 className="mb-2 text-sm font-semibold text-neutral-500">Volume (8 weeks)</h2>
            {dash.data && <Sparkline values={dash.data.volume.map((v) => v.attempts)} width={260} height={36} />}
            <div className="mt-1 text-xs text-neutral-400">
              {dash.data?.volume.reduce((s, v) => s + v.attempts, 0) ?? 0} attempts total
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MasteryTree({ nodes, target }: { nodes: TaxonomyNodeWithMastery[]; target: number }) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const byParent = useMemo(() => {
    const m = new Map<string | null, TaxonomyNodeWithMastery[]>();
    for (const n of nodes) {
      if (!m.has(n.parentId)) m.set(n.parentId, []);
      m.get(n.parentId)!.push(n);
    }
    return m;
  }, [nodes]);

  const rollup = useMemo(() => {
    const scores = new Map<string, number>();
    const compute = (id: string): number[] => {
      const children = byParent.get(id) ?? [];
      if (children.length === 0) {
        const n = nodes.find((x) => x.id === id);
        return n?.mastery ? [n.mastery.masteryScore] : [0];
      }
      const all = children.flatMap((c) => compute(c.id));
      scores.set(id, all.reduce((s, x) => s + x, 0) / Math.max(1, all.length));
      return all;
    };
    for (const track of byParent.get(null) ?? []) compute(track.id);
    return scores;
  }, [nodes, byParent]);

  const render = (parent: string | null, depth: number) =>
    (byParent.get(parent) ?? []).map((n) => {
      const children = byParent.get(n.id) ?? [];
      const isOpen = open[n.id] ?? depth === 0 ? open[n.id] ?? false : false;
      const score = n.mastery?.masteryScore ?? rollup.get(n.id) ?? 0;
      return (
        <div key={n.id} style={{ marginLeft: depth * 16 }}>
          <div className="flex items-center gap-2 py-1">
            {children.length > 0 ? (
              <button
                className="w-4 text-xs text-neutral-400"
                onClick={() => setOpen((o) => ({ ...o, [n.id]: !isOpen }))}
              >
                {isOpen ? "▾" : "▸"}
              </button>
            ) : (
              <span className="w-4" />
            )}
            {n.level === "subtopic" ? (
              <>
                <Link
                  to="/topics/$topicId"
                  params={{ topicId: n.id }}
                  className="flex-1 truncate text-sm hover:underline"
                >
                  {n.name}
                  {!n.builtin && <span className="ml-1 text-xs text-neutral-400">(custom)</span>}
                </Link>
                {n.mastery && <TierChip tier={n.mastery.tier} />}
                {n.mastery && n.mastery.dueCount > 0 && (
                  <span className="chip bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300">
                    {n.mastery.dueCount} due
                  </span>
                )}
                <MasteryBar score={score} target={target} />
              </>
            ) : (
              <>
                <span className="flex-1 truncate text-sm font-medium">{n.name}</span>
                <MasteryBar score={score} target={target} />
              </>
            )}
          </div>
          {isOpen && render(n.id, depth + 1)}
        </div>
      );
    });

  return <div>{render(null, 0)}</div>;
}
