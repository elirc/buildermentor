import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { Debrief, PresentableItem } from "@shipshape/shared";
import { api } from "../api.js";
import { Markdown } from "../components/Markdown.js";
import { CitationsPanel } from "../components/Citations.js";

interface SimSession {
  session: {
    id: string;
    blocks: {
      modality: string;
      minutes: number;
      itemCount: number;
      difficulty: number;
      items: PresentableItem[];
    }[];
  };
}

type Stage = "intro" | "running" | "grading" | "debrief";

export function SimRunnerPage() {
  const { sessionId } = useParams({ from: "/app/simulator/$sessionId" });
  const stored = sessionStorage.getItem(`sim-${sessionId}`);
  const sim: SimSession | null = stored ? JSON.parse(stored) : null;

  const [stage, setStage] = useState<Stage>(sim ? "intro" : "grading");
  const [blockIdx, setBlockIdx] = useState(0);
  const [itemIdx, setItemIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { chosen?: string; text?: string }>>({});
  const submitted = useRef(new Set<string>());
  const blockStarted = useRef(Date.now());

  const block = sim?.session.blocks[blockIdx] ?? null;
  const item = block?.items[itemIdx] ?? null;
  const isMcq = item?.modality.includes("mcq");

  const debrief = useQuery({
    queryKey: ["debrief", sessionId],
    queryFn: () => api.get<{ status: string; debrief?: Debrief }>(`/api/simulator/${sessionId}/debrief`),
    enabled: stage === "grading" || stage === "debrief",
    refetchInterval: (q) => (q.state.data?.status === "ready" ? false : 2500),
  });
  useEffect(() => {
    if (debrief.data?.status === "ready" && stage === "grading") setStage("debrief");
  }, [debrief.data?.status, stage]);

  const submitItem = useCallback(
    async (it: PresentableItem, ans: { chosen?: string; text?: string }) => {
      if (submitted.current.has(it.id)) return;
      submitted.current.add(it.id);
      const response = it.modality.includes("mcq")
        ? { chosen: ans.chosen ?? "a" }
        : { text: ans.text ?? "" };
      try {
        await api.post(`/api/study-sessions/${sessionId}/attempts`, {
          itemId: it.id,
          response,
          elapsedMs: Date.now() - blockStarted.current,
        });
      } catch {
        // simulator keeps moving; grading job reconciles
      }
    },
    [sessionId],
  );

  const finishLoop = useCallback(async () => {
    setStage("grading");
    await api.post(`/api/simulator/${sessionId}/finish`, {});
  }, [sessionId]);

  const endBlock = useCallback(async () => {
    if (!block) return;
    // auto-submit everything answered-but-unsubmitted in this block
    for (const it of block.items) {
      const ans = answers[it.id];
      if (ans && (ans.chosen || ans.text)) await submitItem(it, ans);
    }
    if (blockIdx + 1 < (sim?.session.blocks.length ?? 0)) {
      setBlockIdx((b) => b + 1);
      setItemIdx(0);
      setStage("intro");
    } else {
      await finishLoop();
    }
  }, [block, answers, blockIdx, sim, submitItem, finishLoop]);

  // countdown
  useEffect(() => {
    if (stage !== "running") return;
    const t = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(t);
          void endBlock();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [stage, endBlock]);

  if (!sim) {
    // arrived without session payload (refresh): show grading/debrief flow
    return <DebriefView sessionId={sessionId} data={debrief.data} />;
  }

  if (stage === "intro" && block) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <div className="text-sm text-neutral-500">
          Block {blockIdx + 1} of {sim.session.blocks.length}
        </div>
        <h1 className="mt-2 text-2xl font-semibold">{block.modality.replace(/_/g, " ")}</h1>
        <div className="mt-1 text-neutral-500">
          {block.minutes}:00 · {block.items.length} item(s) · difficulty {block.difficulty}
        </div>
        {block.items.length === 0 ? (
          <div className="mt-6 text-sm text-amber-600">
            No items available for this block (study these topics first). It will be skipped.
          </div>
        ) : null}
        <button
          className="btn-primary mt-6"
          onClick={() => {
            if (block.items.length === 0) {
              void endBlock();
              return;
            }
            setSecondsLeft(block.minutes * 60);
            blockStarted.current = Date.now();
            setStage("running");
          }}
        >
          {block.items.length === 0 ? "Skip block" : "Start block"}
        </button>
      </div>
    );
  }

  if (stage === "running" && block && item) {
    const mm = Math.floor(secondsLeft / 60);
    const ss = String(secondsLeft % 60).padStart(2, "0");
    const ans = answers[item.id] ?? {};
    return (
      <div className="mx-auto max-w-3xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="text-sm text-neutral-500">
            Block {blockIdx + 1}/{sim.session.blocks.length} · item {itemIdx + 1}/{block.items.length}
          </div>
          <div className={`font-mono text-lg ${secondsLeft < 60 ? "text-red-600" : ""}`}>
            {mm}:{ss}
          </div>
        </div>
        <div className="card">
          {item.modality === "code_review" ? (
            <pre className="overflow-x-auto rounded-md bg-[#16181d] p-4 text-sm text-neutral-200">
              <code>{String(item.payload.code ?? "")}</code>
            </pre>
          ) : (
            <Markdown>
              {String(item.payload.stem ?? item.payload.scenario ?? item.payload.question ?? "")}
            </Markdown>
          )}

          {isMcq ? (
            <div className="mt-4 space-y-2">
              {(item.payload.options as { id: string; text: string }[]).map((o, i) => (
                <button
                  key={o.id}
                  onClick={() => setAnswers((a) => ({ ...a, [item.id]: { chosen: o.id } }))}
                  className={`block w-full rounded-md border px-3 py-2 text-left text-sm ${
                    ans.chosen === o.id
                      ? "border-sky-500 bg-sky-50 dark:bg-sky-950"
                      : "border-neutral-200 dark:border-neutral-800"
                  }`}
                >
                  <span className="mr-2 text-neutral-400">{i + 1}.</span>
                  {o.text}
                </button>
              ))}
            </div>
          ) : (
            <textarea
              className="input mt-4 min-h-48"
              placeholder="Your answer…"
              value={ans.text ?? ""}
              onChange={(e) => setAnswers((a) => ({ ...a, [item.id]: { text: e.target.value } }))}
            />
          )}

          <div className="mt-4 flex justify-between">
            <span className="text-xs text-neutral-400">Answers submit when you advance or the timer expires.</span>
            <button
              className="btn-primary"
              onClick={async () => {
                await submitItem(item, answers[item.id] ?? {});
                if (itemIdx + 1 < block.items.length) setItemIdx((i) => i + 1);
                else void endBlock();
              }}
            >
              {itemIdx + 1 < block.items.length ? "Next item" : "Finish block"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <DebriefView sessionId={sessionId} data={debrief.data} />;
}

function DebriefView({
  sessionId,
  data,
}: {
  sessionId: string;
  data?: { status: string; debrief?: Debrief };
}) {
  if (!data || data.status !== "ready" || !data.debrief) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <div className="text-lg font-medium">Grading your loop…</div>
        <div className="mt-2 text-sm text-neutral-500">
          Production answers are graded against rubrics; the debrief assembles automatically.
        </div>
        <div className="mx-auto mt-6 h-1.5 w-48 animate-pulse rounded-full bg-sky-300" />
      </div>
    );
  }
  const d = data.debrief;
  const signalCls =
    d.overall.signal === "strong"
      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
      : d.overall.signal === "mixed"
        ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
        : "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300";

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-xl font-semibold">Loop debrief</h1>
      <div className={`rounded-md px-4 py-3 ${signalCls}`}>
        <div className="font-semibold">Hire signal: {d.overall.signal.replace("_", " ")}</div>
        <div className="mt-1 text-sm">{d.overall.summary}</div>
      </div>
      {d.blocks.map((b, i) => {
        const score = d.perBlockScores.find((s) => s.modality === b.modality);
        return (
          <div key={i} className="card">
            <div className="mb-1 flex justify-between text-sm font-medium">
              <span>{b.modality.replace(/_/g, " ")}</span>
              {score && (
                <span className="tabular-nums text-neutral-500">
                  {score.score.toFixed(1)}/{score.maxScore}
                </span>
              )}
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">{b.summary}</p>
          </div>
        );
      })}
      <div className="card">
        <h2 className="mb-1 text-sm font-semibold text-neutral-500">Highest-leverage improvements</h2>
        <ul className="list-disc pl-5 text-sm">
          {d.overall.improvements.map((im, i) => (
            <li key={i}>{im}</li>
          ))}
        </ul>
      </div>
      <Link to="/" className="btn-secondary">Back to dashboard</Link>
    </div>
  );
}
