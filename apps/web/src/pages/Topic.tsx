import { useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiClientError } from "../api.js";
import { Sparkline } from "../components/charts.js";

interface TopicDetail {
  topic: {
    id: string;
    name: string;
    description: string;
    midExpectation: string | null;
    seniorExpectation: string | null;
    productionModality: string | null;
  };
  history: { date: string; attempts: number; accuracy: number }[];
  grounding: {
    chunk_id: string;
    source_id: string;
    source_title: string;
    heading_path: string[];
    page_number: number | null;
    confidence: number;
  }[];
}

interface BankItem {
  id: string;
  modality: string;
  tier: string;
  difficulty: number;
  status: string;
  stem: string;
  grounded: boolean;
}

export function TopicPage() {
  const { topicId } = useParams({ from: "/app/topics/$topicId" });
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [msg, setMsg] = useState("");

  const detail = useQuery({
    queryKey: ["topic", topicId],
    queryFn: () => api.get<TopicDetail>(`/api/topics/${topicId}/detail`),
  });
  const bank = useQuery({
    queryKey: ["topic-items", topicId],
    queryFn: () => api.get<{ items: BankItem[] }>(`/api/topics/${topicId}/items`),
  });

  const practice = useMutation({
    mutationFn: () => api.post<{ session: { id: string } }>("/api/study-sessions", { topicFilter: [topicId] }),
    onSuccess: (d) => navigate({ to: "/study/$sessionId", params: { sessionId: d.session.id } }),
    onError: (e) => setMsg(e instanceof ApiClientError ? e.message : "Could not start"),
  });

  const generate = useMutation({
    mutationFn: () => api.post(`/api/topics/${topicId}/generate`, {}),
    onSuccess: () => {
      setMsg("Generation queued — the bank tops up in the background.");
      setTimeout(() => qc.invalidateQueries({ queryKey: ["topic-items", topicId] }), 4000);
    },
  });

  const retire = useMutation({
    mutationFn: (id: string) => api.post(`/api/items/${id}/retire`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["topic-items", topicId] }),
  });

  if (!detail.data) return <div className="p-8 text-sm text-neutral-500">Loading…</div>;
  const t = detail.data.topic;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{t.name}</h1>
          <p className="max-w-2xl text-sm text-neutral-500">{t.description}</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-primary" onClick={() => practice.mutate()} disabled={practice.isPending}>
            Practice this topic
          </button>
          <button className="btn-secondary" onClick={() => generate.mutate()} disabled={generate.isPending}>
            Generate more items
          </button>
        </div>
      </div>
      {msg && <div className="text-sm text-sky-600">{msg}</div>}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card">
          <h2 className="mb-1 text-sm font-semibold text-neutral-500">Mid-level expectation</h2>
          <p className="text-sm">{t.midExpectation ?? "—"}</p>
        </div>
        <div className="card">
          <h2 className="mb-1 text-sm font-semibold text-neutral-500">Senior-level expectation</h2>
          <p className="text-sm">{t.seniorExpectation ?? "—"}</p>
        </div>
      </div>

      <div className="card">
        <h2 className="mb-2 text-sm font-semibold text-neutral-500">Mastery history</h2>
        {detail.data.history.length ? (
          <div className="flex items-end gap-6">
            <Sparkline values={detail.data.history.map((h) => h.accuracy)} width={300} height={40} />
            <div className="text-xs text-neutral-500">
              {detail.data.history.reduce((s, h) => s + h.attempts, 0)} attempts over{" "}
              {detail.data.history.length} active days
            </div>
          </div>
        ) : (
          <div className="text-sm text-neutral-400">No attempts yet — hit Practice to start.</div>
        )}
      </div>

      <div className="card">
        <h2 className="mb-2 text-sm font-semibold text-neutral-500">
          Item bank ({bank.data?.items.filter((i) => i.status === "active").length ?? 0} active)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-neutral-500">
                <th className="py-1 pr-3">Stem</th>
                <th className="py-1 pr-3">Modality</th>
                <th className="py-1 pr-3">Diff</th>
                <th className="py-1 pr-3">Grounded</th>
                <th className="py-1" />
              </tr>
            </thead>
            <tbody>
              {bank.data?.items.map((i) => (
                <tr key={i.id} className="border-t border-neutral-100 dark:border-neutral-800">
                  <td className="max-w-md truncate py-1.5 pr-3">{i.stem}</td>
                  <td className="py-1.5 pr-3 text-neutral-500">{i.modality}</td>
                  <td className="py-1.5 pr-3 text-neutral-500">{i.difficulty}</td>
                  <td className="py-1.5 pr-3">{i.grounded ? "📖" : "—"}</td>
                  <td className="py-1.5 text-right">
                    {i.status === "active" ? (
                      <button className="text-xs text-neutral-400 hover:text-red-600" onClick={() => retire.mutate(i.id)}>
                        retire
                      </button>
                    ) : (
                      <span className="text-xs text-neutral-400">retired</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h2 className="mb-2 text-sm font-semibold text-neutral-500">Grounding chunks</h2>
        {detail.data.grounding.length ? (
          <div className="space-y-1 text-sm">
            {detail.data.grounding.map((g) => (
              <div key={g.chunk_id} className="flex items-center gap-2">
                <Link
                  to="/library/$sourceId"
                  params={{ sourceId: g.source_id }}
                  search={{ chunk: g.chunk_id }}
                  className="truncate hover:underline"
                >
                  {g.source_title} · {(g.heading_path ?? []).join(" › ") || "…"}
                  {g.page_number != null && ` · p.${g.page_number}`}
                </Link>
                <span className="ml-auto text-xs tabular-nums text-neutral-400">
                  {Math.round(g.confidence * 100)}%
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-sm text-neutral-400">
            No grounding sources — add one in the <Link className="underline" to="/library">Library</Link> to
            ground questions in your own material.
          </div>
        )}
      </div>
    </div>
  );
}
