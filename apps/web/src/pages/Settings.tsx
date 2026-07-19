import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api.js";
import { useMe } from "../components/Layout.js";

const LANGS = ["TypeScript", "C#", "Python", "Java", "Go"];

export function SettingsPage() {
  const me = useMe();
  const qc = useQueryClient();
  const [saved, setSaved] = useState(false);
  const s = me.data?.user.settings;

  const [form, setForm] = useState(() => ({
    targetLevel: s?.targetLevel ?? "mid",
    sessionSize: s?.sessionSize ?? 12,
    codeLanguages: s?.codeLanguages ?? ["TypeScript", "C#"],
    dailyLlmBudgetUsd: s?.dailyLlmBudgetUsd ?? 3,
  }));

  const save = useMutation({
    mutationFn: () => api.patch("/api/settings", form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["me"] });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    },
  });

  const usage = useQuery({
    queryKey: ["llm-usage"],
    queryFn: () =>
      api.get<{
        today: { calls: number; costUsd: number };
        month: { calls: number; costUsd: number };
        byPurpose: { purpose: string; calls: number; costUsd: number }[];
      }>("/api/llm-usage"),
  });

  const invites = useQuery({
    queryKey: ["invites"],
    queryFn: () => api.get<{ invites: { code: string; used: boolean }[] }>("/api/invites"),
    enabled: !!me.data?.user.isOwner,
    retry: false,
  });
  const mint = useMutation({
    mutationFn: () => api.post<{ code: string }>("/api/invites", {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["invites"] }),
  });

  if (!s) return null;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-xl font-semibold">Settings</h1>

      <div className="card space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium">Target level</label>
          <div className="flex gap-2">
            {(["mid", "senior"] as const).map((lvl) => (
              <button
                key={lvl}
                className={form.targetLevel === lvl ? "btn-primary" : "btn-secondary"}
                onClick={() => setForm({ ...form, targetLevel: lvl })}
              >
                {lvl}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-neutral-500">Colors the mastery map against mid (0.65) or senior (0.85) bars.</p>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Session size: {form.sessionSize} items</label>
          <input
            type="range" min={6} max={30}
            value={form.sessionSize}
            onChange={(e) => setForm({ ...form, sessionSize: Number(e.target.value) })}
            className="w-full"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Code languages</label>
          <div className="flex flex-wrap gap-3 text-sm">
            {LANGS.map((l) => (
              <label key={l} className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={form.codeLanguages.includes(l)}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      codeLanguages: e.target.checked
                        ? [...form.codeLanguages, l]
                        : form.codeLanguages.filter((x) => x !== l),
                    })
                  }
                />
                {l}
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Daily LLM budget (USD)</label>
          <input
            type="number" min={0} step={0.5}
            className="input w-32"
            value={form.dailyLlmBudgetUsd}
            onChange={(e) => setForm({ ...form, dailyLlmBudgetUsd: Number(e.target.value) })}
          />
          <p className="mt-1 text-xs text-neutral-500">
            When exhausted: generation pauses until tomorrow, recall falls back to self-grading,
            production grading queues. MCQ study never blocks.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button className="btn-primary" onClick={() => save.mutate()} disabled={save.isPending}>
            Save settings
          </button>
          {saved && <span className="text-sm text-emerald-600">Saved ✓</span>}
        </div>
      </div>

      <div className="card">
        <h2 className="mb-2 text-sm font-semibold text-neutral-500">LLM usage</h2>
        {usage.data && (
          <div className="space-y-2 text-sm">
            <div className="flex gap-8">
              <div>
                <div className="text-lg font-semibold tabular-nums">${usage.data.today.costUsd.toFixed(3)}</div>
                <div className="text-xs text-neutral-500">today · {usage.data.today.calls} calls</div>
              </div>
              <div>
                <div className="text-lg font-semibold tabular-nums">${usage.data.month.costUsd.toFixed(2)}</div>
                <div className="text-xs text-neutral-500">this month · {usage.data.month.calls} calls</div>
              </div>
            </div>
            <table className="w-full text-xs">
              <tbody>
                {usage.data.byPurpose.map((p) => (
                  <tr key={p.purpose} className="border-t border-neutral-100 dark:border-neutral-800">
                    <td className="py-1">{p.purpose}</td>
                    <td className="py-1 text-right tabular-nums">{p.calls} calls</td>
                    <td className="py-1 text-right tabular-nums">${p.costUsd.toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {me.data?.user.isOwner && (
        <div className="card">
          <h2 className="mb-2 text-sm font-semibold text-neutral-500">Invites</h2>
          <button className="btn-secondary" onClick={() => mint.mutate()}>Mint invite code</button>
          <div className="mt-2 space-y-1 font-mono text-sm">
            {invites.data?.invites.map((i) => (
              <div key={i.code} className={i.used ? "text-neutral-400 line-through" : ""}>
                {i.code}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
