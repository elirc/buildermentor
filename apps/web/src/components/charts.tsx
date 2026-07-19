// Minimal inline charts: bar forecast, sparkline, mastery bar.

export function MasteryBar({ score, target }: { score: number; target: number }) {
  const pct = Math.round(score * 100);
  const color =
    score >= target ? "bg-emerald-500" : score >= target * 0.6 ? "bg-amber-500" : "bg-neutral-400";
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
        <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-8 text-right text-xs tabular-nums text-neutral-500">{pct}%</span>
    </div>
  );
}

export function BarChart({ data, height = 60 }: { data: { label: string; value: number }[]; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex items-end gap-1" style={{ height }}>
      {data.map((d, i) => (
        <div key={i} className="flex flex-1 flex-col items-center gap-1" title={`${d.label}: ${d.value}`}>
          <div
            className="w-full rounded-sm bg-sky-500/80"
            style={{ height: `${Math.max(2, (d.value / max) * (height - 18))}px` }}
          />
          <div className="text-[10px] text-neutral-400">{d.label}</div>
        </div>
      ))}
    </div>
  );
}

export function Sparkline({ values, width = 240, height = 36 }: { values: number[]; width?: number; height?: number }) {
  if (values.length === 0) return null;
  const max = Math.max(1, ...values);
  const step = width / Math.max(1, values.length - 1);
  const points = values.map((v, i) => `${i * step},${height - 2 - (v / max) * (height - 6)}`).join(" ");
  return (
    <svg width={width} height={height} className="text-sky-500">
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export const TIER_LABEL: Record<string, { label: string; cls: string }> = {
  unseen: { label: "unseen", cls: "bg-neutral-200 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400" },
  recognition: { label: "recognition", cls: "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300" },
  recall: { label: "recall", cls: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300" },
  production: { label: "production", cls: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300" },
  proficient: { label: "proficient", cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" },
  decaying: { label: "decaying", cls: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300" },
};

export function TierChip({ tier }: { tier: string }) {
  const t = TIER_LABEL[tier] ?? TIER_LABEL.unseen!;
  return <span className={`chip ${t.cls}`}>{t.label}</span>;
}
