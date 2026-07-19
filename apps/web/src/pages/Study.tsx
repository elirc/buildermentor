import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { AttemptResult, Confidence, PresentableItem, SelfGrade } from "@shipshape/shared";
import { api, ApiClientError } from "../api.js";
import { Markdown } from "../components/Markdown.js";
import { CitationsPanel } from "../components/Citations.js";

type Phase = "answering" | "recall_reveal" | "result";

interface SessionData {
  session: { id: string; kind: string; status?: string; items: PresentableItem[] };
  attempts: { itemId: string }[];
}

export function StudyPage() {
  const { sessionId } = useParams({ from: "/app/study/$sessionId" });
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({
    queryKey: ["session", sessionId],
    queryFn: () => api.get<SessionData>(`/api/study-sessions/${sessionId}`),
    staleTime: Infinity,
  });

  if (isLoading) return <div className="p-8 text-sm text-neutral-500">Loading session…</div>;
  if (!data) return null;
  return <Runner sessionId={sessionId} initialItems={data.session.items} attempted={data.attempts.map((a) => a.itemId)} />;
}

function Runner({
  sessionId,
  initialItems,
  attempted,
}: {
  sessionId: string;
  initialItems: PresentableItem[];
  attempted: string[];
}) {
  const navigate = useNavigate();
  const [queue, setQueue] = useState<PresentableItem[]>(() =>
    initialItems.filter((i) => !attempted.includes(i.id)),
  );
  const [done, setDone] = useState(attempted.length);
  const [phase, setPhase] = useState<Phase>("answering");
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [confidence, setConfidence] = useState<Confidence>("unsure");
  const [text, setText] = useState("");
  const [chosen, setChosen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [requeued, setRequeued] = useState<Set<string>>(new Set());
  const startedAt = useRef(Date.now());

  const item = queue[0] ?? null;
  const total = initialItems.length + (queue.length + done - initialItems.length);
  const isMcq = item?.modality === "mcq" || item?.modality === "code_reading_mcq";
  const isRecall = item?.modality === "recall" || item?.modality === "code_reading_recall";

  const finish = useCallback(async () => {
    await api.post(`/api/study-sessions/${sessionId}/complete`);
    navigate({ to: "/session/$sessionId/summary", params: { sessionId } });
  }, [sessionId, navigate]);

  const advance = useCallback(
    (lastGrade: number | null, lastItem: PresentableItem) => {
      setQueue((q) => {
        let next = q.slice(1);
        // §9.1: lapsed items re-enter the queue tail once
        if (lastGrade === 0 && !requeued.has(lastItem.id)) {
          next = [...next, lastItem];
          setRequeued((r) => new Set(r).add(lastItem.id));
        } else {
          setDone((d) => d + 1);
        }
        return next;
      });
      setPhase("answering");
      setResult(null);
      setChosen(null);
      setText("");
      setConfidence("unsure");
      setError("");
      startedAt.current = Date.now();
    },
    [requeued],
  );

  useEffect(() => {
    if (queue.length === 0 && done > 0) void finish();
  }, [queue.length, done, finish]);

  const submit = useCallback(
    async (response: Record<string, unknown>) => {
      if (!item || busy) return;
      setBusy(true);
      setError("");
      try {
        const { result } = await api.post<{ result: AttemptResult }>(
          `/api/study-sessions/${sessionId}/attempts`,
          { itemId: item.id, response, confidence, elapsedMs: Date.now() - startedAt.current },
        );
        setResult(result);
        if (result.pending && (item.modality === "recall" || item.modality === "code_reading_recall")) {
          setPhase("recall_reveal");
        } else {
          setPhase("result");
          if (result.gateProgress?.advanced) {
            setToast(`${result.gateProgress.currentTier} tier unlocked for ${result.gateProgress.topicName} ▸`);
            setTimeout(() => setToast(""), 5000);
          }
        }
      } catch (e) {
        setError(e instanceof ApiClientError ? e.message : "Submission failed — retry.");
      } finally {
        setBusy(false);
      }
    },
    [item, busy, sessionId, confidence],
  );

  const selfGrade = useCallback(
    async (sg: SelfGrade) => {
      if (!result || busy) return;
      setBusy(true);
      try {
        const res = await api.post<{ result: AttemptResult }>(`/api/attempts/${result.attemptId}/self-grade`, {
          selfGrade: sg,
        });
        setResult(res.result);
        setPhase("result");
        if (res.result.gateProgress?.advanced) {
          setToast(`${res.result.gateProgress.currentTier} tier unlocked for ${res.result.gateProgress.topicName} ▸`);
          setTimeout(() => setToast(""), 5000);
        }
      } catch (e) {
        setError(e instanceof ApiClientError ? e.message : "Self-grade failed — retry.");
      } finally {
        setBusy(false);
      }
    },
    [result, busy],
  );

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
      if (!item) return;
      if (phase === "answering" && isMcq) {
        if (["1", "2", "3", "4"].includes(e.key)) setChosen(["a", "b", "c", "d"][Number(e.key) - 1]!);
        if (e.key === "g") setConfidence("guess");
        if (e.key === "u") setConfidence("unsure");
        if (e.key === "c") setConfidence("confident");
        if (e.key === "Enter" && chosen) void submit({ chosen });
      } else if (phase === "recall_reveal") {
        if (e.key === "1") void selfGrade("forgot");
        if (e.key === "2") void selfGrade("partial");
        if (e.key === "3") void selfGrade("got_it");
      } else if (phase === "result") {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          advance(result?.grade ?? null, item);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, isMcq, chosen, item, result, submit, selfGrade, advance]);

  if (!item) {
    return <div className="p-8 text-sm text-neutral-500">Wrapping up…</div>;
  }

  return (
    <div className="mx-auto max-w-3xl">
      {toast && (
        <div className="fixed right-4 top-16 z-30 rounded-md bg-emerald-600 px-4 py-2 text-sm text-white shadow-lg">
          {toast}
        </div>
      )}

      <div className="mb-4 flex items-center gap-2">
        <div className="flex gap-1">
          {Array.from({ length: done + queue.length }, (_, i) => (
            <div
              key={i}
              className={`h-1.5 w-4 rounded-full ${i < done ? "bg-emerald-500" : i === done ? "bg-sky-500" : "bg-neutral-300 dark:bg-neutral-700"}`}
            />
          ))}
        </div>
        <div className="ml-auto text-xs text-neutral-500">
          {item.topicName} · {item.modality.replace(/_/g, " ")} · d{item.difficulty}
        </div>
      </div>

      <div className="card">
        {/* stem */}
        {item.modality === "code_review" ? (
          <div>
            <div className="mb-2 text-sm text-neutral-500">
              Review this {String(item.payload.language ?? "code")} as if for a teammate's PR:
            </div>
            <pre className="overflow-x-auto rounded-md bg-[#16181d] p-4 text-sm text-neutral-200">
              <code>
                {String(item.payload.code ?? "")
                  .split("\n")
                  .map((l, i) => `${String(i + 1).padStart(3)} | ${l}`)
                  .join("\n")}
              </code>
            </pre>
          </div>
        ) : (
          <Markdown>
            {String(
              item.payload.stem ?? item.payload.scenario ?? item.payload.question ?? "",
            )}
          </Markdown>
        )}

        {/* answer area */}
        {phase === "answering" && isMcq && (
          <div className="mt-4 space-y-2">
            {(item.payload.options as { id: string; text: string }[]).map((o, i) => (
              <button
                key={o.id}
                onClick={() => setChosen(o.id)}
                className={`block w-full rounded-md border px-3 py-2 text-left text-sm transition-colors ${
                  chosen === o.id
                    ? "border-sky-500 bg-sky-50 dark:bg-sky-950"
                    : "border-neutral-200 hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-800/50"
                }`}
              >
                <span className="mr-2 text-neutral-400">{i + 1}.</span>
                {o.text}
              </button>
            ))}
            {chosen && (
              <div className="flex items-center gap-2 pt-2">
                <ConfidencePicker value={confidence} onChange={setConfidence} />
                <button className="btn-primary ml-auto" disabled={busy} onClick={() => submit({ chosen })}>
                  {busy ? "Grading…" : "Submit ⏎"}
                </button>
              </div>
            )}
          </div>
        )}

        {phase === "answering" && !isMcq && (
          <div className="mt-4 space-y-2">
            <textarea
              className="input min-h-40 font-sans"
              placeholder={
                isRecall
                  ? "Write your answer from memory — key points matter more than polish."
                  : "Write your answer (bullets fine). Aim for substance over length."
              }
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <div className="flex items-center gap-2">
              <span className="text-xs text-neutral-400">{text.trim().split(/\s+/).filter(Boolean).length} words</span>
              <ConfidencePicker value={confidence} onChange={setConfidence} />
              <button
                className="btn-primary ml-auto"
                disabled={busy || text.trim().length === 0}
                onClick={() => submit({ text })}
              >
                {busy
                  ? item.tier === "production"
                    ? "Grading against rubric… (~15s)"
                    : "Checking…"
                  : isRecall
                    ? "Show answer"
                    : "Submit for grading"}
              </button>
            </div>
          </div>
        )}

        {phase === "recall_reveal" && result && (
          <div className="mt-4 space-y-3">
            <div className="rounded-md bg-neutral-100 p-3 dark:bg-neutral-800">
              <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-neutral-500">Model answer</div>
              <Markdown>{result.modelAnswer ?? ""}</Markdown>
              {result.keyPoints && (
                <ul className="mt-2 list-disc pl-5 text-sm text-neutral-600 dark:text-neutral-400">
                  {result.keyPoints.map((k, i) => (
                    <li key={i}>{k}</li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-neutral-500">How did you do?</span>
              <button className="btn-secondary" disabled={busy} onClick={() => selfGrade("forgot")}>1 · Forgot</button>
              <button className="btn-secondary" disabled={busy} onClick={() => selfGrade("partial")}>2 · Partial</button>
              <button className="btn-secondary" disabled={busy} onClick={() => selfGrade("got_it")}>3 · Got it</button>
            </div>
          </div>
        )}

        {phase === "result" && result && (
          <ResultView item={item} result={result} onNext={() => advance(result.grade, item)} />
        )}

        {error && <div className="mt-3 text-sm text-red-600">{error}</div>}
      </div>

      <div className="mt-3 flex justify-between text-xs text-neutral-400">
        <span>Keys: 1-4 options · g/u/c confidence · ⏎ submit/next</span>
        <button className="underline" onClick={() => finish()}>End session early</button>
      </div>
    </div>
  );
}

function ConfidencePicker({ value, onChange }: { value: Confidence; onChange: (c: Confidence) => void }) {
  const opts: { v: Confidence; label: string }[] = [
    { v: "guess", label: "Guess" },
    { v: "unsure", label: "Unsure" },
    { v: "confident", label: "Confident" },
  ];
  return (
    <div className="flex gap-1">
      {opts.map((o) => (
        <button
          key={o.v}
          onClick={() => onChange(o.v)}
          className={`chip border ${
            value === o.v
              ? "border-sky-500 bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
              : "border-neutral-300 text-neutral-500 dark:border-neutral-700"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function ResultView({
  item,
  result,
  onNext,
}: {
  item: PresentableItem;
  result: AttemptResult;
  onNext: () => void;
}) {
  const grade = result.grade ?? 0;
  const banner =
    grade >= 1
      ? { txt: "Correct", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" }
      : grade >= 0.5
        ? { txt: "Partially right", cls: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" }
        : { txt: "Incorrect", cls: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300" };

  const fb = result.feedback as
    | null
    | {
        llmGrade?: number | null;
        note?: string;
        disagreed?: boolean;
        perCriterion?: { criterion: string; points: number; note: string }[];
        strongest?: string;
        improvement?: string;
        totalPoints?: number;
        maxPoints?: number;
        redFlags?: string[];
        scopeRead?: string;
        found?: { line: number; description: string }[];
        missed?: { line: number; description: string }[];
        falsePositives?: string[];
        toneNote?: string;
      };

  return (
    <div className="mt-4 space-y-3">
      <div className={`rounded-md px-3 py-2 text-sm font-medium ${banner.cls}`}>
        {banner.txt}
        {fb?.totalPoints !== undefined && ` · ${fb.totalPoints}/${fb.maxPoints} rubric points`}
        {result.memory && (
          <span className="ml-2 font-normal opacity-70">
            next review {new Date(result.memory.dueAt).toLocaleDateString()}
          </span>
        )}
      </div>

      {result.correctOption && grade < 1 && (
        <div className="text-sm">
          <span className="text-neutral-500">Correct answer: </span>
          <b>{result.correctOption.toUpperCase()}</b>
          {result.chosenRationale && (
            <div className="mt-1 text-neutral-600 dark:text-neutral-400">
              Why yours was tempting: {result.chosenRationale}
            </div>
          )}
        </div>
      )}

      {fb?.disagreed && (
        <div className="rounded-md bg-amber-50 p-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
          Your self-grade disagreed with the checker. {fb.note}
        </div>
      )}
      {fb?.note && !fb.disagreed && fb.note.length > 0 && (
        <div className="text-sm text-neutral-600 dark:text-neutral-400">Checker: {fb.note}</div>
      )}

      {fb?.perCriterion && (
        <div className="space-y-1 text-sm">
          {fb.perCriterion.map((c) => (
            <div key={c.criterion} className="flex gap-2">
              <span className={`w-10 text-right font-mono ${c.points === 2 ? "text-emerald-600" : c.points === 1 ? "text-amber-600" : "text-red-600"}`}>
                {c.points}/2
              </span>
              <span className="font-medium">{c.criterion}</span>
              <span className="text-neutral-500">— {c.note}</span>
            </div>
          ))}
          {fb.scopeRead && <div className="text-neutral-500">Scope reads as: <b>{fb.scopeRead}</b></div>}
          {fb.redFlags && fb.redFlags.length > 0 && (
            <div className="text-red-600">Red flags: {fb.redFlags.join("; ")}</div>
          )}
          {fb.strongest && <div className="text-emerald-700 dark:text-emerald-400">✦ {fb.strongest}</div>}
          {fb.improvement && <div className="text-sky-700 dark:text-sky-400">↗ {fb.improvement}</div>}
        </div>
      )}

      {fb?.found && (
        <div className="space-y-1 text-sm">
          <div className="text-emerald-700 dark:text-emerald-400">
            Found {fb.found.length} issue(s): {fb.found.map((f) => `L${f.line}`).join(", ")}
          </div>
          {fb.missed && fb.missed.length > 0 && (
            <div className="text-red-600">
              Missed: {fb.missed.map((m) => `L${m.line} — ${m.description}`).join("; ")}
            </div>
          )}
          {fb.falsePositives && fb.falsePositives.length > 0 && (
            <div className="text-amber-600">False positives: {fb.falsePositives.join("; ")}</div>
          )}
          {fb.toneNote && <div className="text-neutral-500">Tone: {fb.toneNote}</div>}
        </div>
      )}

      {result.explanation && (
        <div className="rounded-md bg-neutral-100 p-3 text-sm dark:bg-neutral-800">
          <Markdown>{result.explanation}</Markdown>
        </div>
      )}

      {grade < 1 && <CitationsPanel citations={result.citations} />}

      {result.gateProgress && (
        <div className="text-xs text-neutral-500">
          {result.gateProgress.topicName}: {result.gateProgress.detail}
        </div>
      )}

      <div className="flex justify-end">
        <button className="btn-primary" onClick={onNext}>Next ⏎</button>
      </div>
    </div>
  );
}
