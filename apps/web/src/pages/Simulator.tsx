import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { LoopBlock, LoopTemplate } from "@shipshape/shared";
import { api, ApiClientError } from "../api.js";

const MODALITIES = [
  "mcq", "recall", "code_reading_mcq", "code_reading_recall",
  "system_design", "behavioral", "code_review",
];

export function SimulatorPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [err, setErr] = useState("");
  const [editing, setEditing] = useState<{ name: string; blocks: LoopBlock[] } | null>(null);

  const templates = useQuery({
    queryKey: ["templates"],
    queryFn: () => api.get<{ templates: LoopTemplate[] }>("/api/loop-templates"),
  });

  const start = useMutation({
    mutationFn: (templateId: string) =>
      api.post<{ session: { id: string } }>("/api/simulator/start", { templateId }),
    onSuccess: (d) => {
      sessionStorage.setItem(`sim-${d.session.id}`, JSON.stringify(d));
      navigate({ to: "/simulator/$sessionId", params: { sessionId: d.session.id } });
    },
    onError: (e) => setErr(e instanceof ApiClientError ? e.message : "Could not start loop"),
  });

  const saveTemplate = useMutation({
    mutationFn: (t: { name: string; blocks: LoopBlock[] }) => api.post("/api/loop-templates", t),
    onSuccess: () => {
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["templates"] });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Interview-loop simulator</h1>
          <p className="text-sm text-neutral-500">
            Timed, mixed-modality mock loops. Blocks auto-submit when the clock hits zero.
          </p>
        </div>
        <button
          className="btn-secondary"
          onClick={() =>
            setEditing({
              name: "My loop",
              blocks: [{ modality: "code_reading_mcq", minutes: 10, itemCount: 6, difficulty: 2, topicFilter: null }],
            })
          }
        >
          New template
        </button>
      </div>
      {err && <div className="text-sm text-red-600">{err}</div>}

      <div className="grid gap-3 md:grid-cols-2">
        {templates.data?.templates.map((t) => (
          <div key={t.id} className="card">
            <div className="mb-2 flex items-center justify-between">
              <div className="font-medium">
                {t.name}
                {t.builtin && <span className="ml-2 chip bg-neutral-200 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400">builtin</span>}
              </div>
              <button className="btn-primary" onClick={() => start.mutate(t.id)} disabled={start.isPending}>
                {start.isPending ? "Picking items…" : "Start"}
              </button>
            </div>
            <div className="space-y-1 text-sm text-neutral-500">
              {(t.blocks as LoopBlock[]).map((b, i) => (
                <div key={i}>
                  {i + 1}. {b.modality.replace(/_/g, " ")} — {b.minutes} min, {b.itemCount} item(s), difficulty {b.difficulty}
                </div>
              ))}
            </div>
            {t.builtin && (
              <button
                className="mt-2 text-xs text-neutral-400 underline"
                onClick={() => setEditing({ name: `${t.name} (copy)`, blocks: t.blocks as LoopBlock[] })}
              >
                Copy & edit
              </button>
            )}
          </div>
        ))}
      </div>

      {editing && (
        <div className="card space-y-3">
          <h2 className="text-sm font-semibold">Template editor</h2>
          <input
            className="input max-w-xs"
            value={editing.name}
            onChange={(e) => setEditing({ ...editing, name: e.target.value })}
          />
          {editing.blocks.map((b, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 text-sm">
              <select
                className="input w-48"
                value={b.modality}
                onChange={(e) => {
                  const blocks = [...editing.blocks];
                  blocks[i] = { ...b, modality: e.target.value as LoopBlock["modality"] };
                  setEditing({ ...editing, blocks });
                }}
              >
                {MODALITIES.map((m) => (
                  <option key={m} value={m}>{m.replace(/_/g, " ")}</option>
                ))}
              </select>
              <label className="text-neutral-500">min</label>
              <input
                type="number" min={1} className="input w-20"
                value={b.minutes}
                onChange={(e) => {
                  const blocks = [...editing.blocks];
                  blocks[i] = { ...b, minutes: Number(e.target.value) };
                  setEditing({ ...editing, blocks });
                }}
              />
              <label className="text-neutral-500">items</label>
              <input
                type="number" min={1} className="input w-20"
                value={b.itemCount}
                onChange={(e) => {
                  const blocks = [...editing.blocks];
                  blocks[i] = { ...b, itemCount: Number(e.target.value) };
                  setEditing({ ...editing, blocks });
                }}
              />
              <label className="text-neutral-500">difficulty</label>
              <input
                type="number" min={1} max={3} className="input w-16"
                value={b.difficulty}
                onChange={(e) => {
                  const blocks = [...editing.blocks];
                  blocks[i] = { ...b, difficulty: Number(e.target.value) };
                  setEditing({ ...editing, blocks });
                }}
              />
              <button
                className="text-xs text-red-500"
                onClick={() => setEditing({ ...editing, blocks: editing.blocks.filter((_, j) => j !== i) })}
              >
                remove
              </button>
            </div>
          ))}
          <div className="flex gap-2">
            <button
              className="btn-secondary"
              onClick={() =>
                setEditing({
                  ...editing,
                  blocks: [...editing.blocks, { modality: "behavioral", minutes: 10, itemCount: 2, difficulty: 2, topicFilter: null }],
                })
              }
            >
              Add block
            </button>
            <button className="btn-primary" onClick={() => saveTemplate.mutate(editing)} disabled={editing.blocks.length === 0}>
              Save template
            </button>
            <button className="btn-secondary" onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
