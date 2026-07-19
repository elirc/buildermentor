import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SourceSummary } from "@shipshape/shared";
import { api, ApiClientError } from "../api.js";

const STATUS_STEPS = ["parsing", "chunking", "embedding", "mapping", "ready"];

interface Proposal {
  id: string;
  sourceTitle: string;
  proposedName: string;
  proposedDesc: string;
  parentTrack: string;
  chunkCount: number;
}

export function LibraryPage() {
  const qc = useQueryClient();
  const [err, setErr] = useState("");
  const [url, setUrl] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const sources = useQuery({
    queryKey: ["sources"],
    queryFn: () => api.get<{ sources: SourceSummary[] }>("/api/sources"),
    refetchInterval: (q) =>
      q.state.data?.sources.some((s) => !["ready", "failed"].includes(s.status)) ? 2000 : false,
  });

  const proposals = useQuery({
    queryKey: ["proposals"],
    queryFn: () => api.get<{ proposals: Proposal[] }>("/api/proposals"),
  });

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData();
      form.append("file", file);
      return api.postForm("/api/sources", form);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sources"] }),
    onError: (e) => setErr(e instanceof ApiClientError ? e.message : "Upload failed"),
  });

  const addUrl = useMutation({
    mutationFn: () => api.post("/api/sources", { url }),
    onSuccess: () => {
      setUrl("");
      qc.invalidateQueries({ queryKey: ["sources"] });
    },
    onError: (e) => setErr(e instanceof ApiClientError ? e.message : "URL fetch failed"),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.del(`/api/sources/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sources"] }),
  });

  const decide = useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) =>
      api.post(`/api/proposals/${id}/${accept ? "accept" : "dismiss"}`, accept ? {} : undefined),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["proposals"] });
      qc.invalidateQueries({ queryKey: ["taxonomy"] });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Library</h1>
        <p className="text-sm text-neutral-500">
          Books, docs, and posts you upload ground generated questions and power review citations.
        </p>
      </div>

      <div
        className="card border-dashed text-center"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files[0];
          if (f) upload.mutate(f);
        }}
      >
        <div className="py-6">
          <div className="text-sm">
            Drag a PDF, EPUB, DOCX, Markdown, or text file here (max 50 MB), or{" "}
            <button className="underline" onClick={() => fileRef.current?.click()}>browse</button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.epub,.docx,.md,.markdown,.txt"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) upload.mutate(f);
              e.target.value = "";
            }}
          />
          <div className="mx-auto mt-4 flex max-w-md gap-2">
            <input
              className="input"
              placeholder="…or paste a URL (blog post, docs page)"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
            <button className="btn-secondary" disabled={!url || addUrl.isPending} onClick={() => addUrl.mutate()}>
              {addUrl.isPending ? "Fetching…" : "Add"}
            </button>
          </div>
          {upload.isPending && <div className="mt-2 text-sm text-sky-600">Uploading…</div>}
          {err && <div className="mt-2 text-sm text-red-600">{err}</div>}
        </div>
      </div>

      {proposals.data && proposals.data.proposals.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-neutral-500">Proposed topics from your uploads</h2>
          {proposals.data.proposals.map((p) => (
            <div key={p.id} className="card flex items-center gap-3">
              <div className="flex-1">
                <div className="text-sm font-medium">{p.proposedName}</div>
                <div className="text-xs text-neutral-500">
                  {p.proposedDesc} · {p.chunkCount} chunks from “{p.sourceTitle}” · track: {p.parentTrack}
                </div>
              </div>
              <button className="btn-primary" onClick={() => decide.mutate({ id: p.id, accept: true })}>Accept</button>
              <button className="btn-secondary" onClick={() => decide.mutate({ id: p.id, accept: false })}>Dismiss</button>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        {sources.data?.sources.length === 0 && (
          <div className="card text-center text-sm text-neutral-500">
            No sources yet. Upload one, or study straight from the built-in taxonomy — questions
            will come from the model's knowledge until you ground them.
          </div>
        )}
        {sources.data?.sources.map((s) => (
          <div key={s.id} className="card flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <Link
                to="/library/$sourceId"
                params={{ sourceId: s.id }}
                className="truncate text-sm font-medium hover:underline"
              >
                {s.title}
              </Link>
              <div className="text-xs text-neutral-500">
                {s.kind.toUpperCase()} · {s.chunkCount} chunks ·{" "}
                {new Date(s.createdAt).toLocaleDateString()}
              </div>
              {s.status === "failed" && (
                <div className="mt-1 text-xs text-red-600">{s.errorMessage}</div>
              )}
              {!["ready", "failed"].includes(s.status) && (
                <div className="mt-1.5 flex items-center gap-2 text-xs">
                  {STATUS_STEPS.map((step, i) => {
                    const cur = STATUS_STEPS.indexOf(s.status);
                    return (
                      <span
                        key={step}
                        className={i < cur ? "text-emerald-600" : i === cur ? "text-sky-600 animate-pulse" : "text-neutral-400"}
                      >
                        {i < cur ? "✓" : i === cur ? "●" : "○"} {step}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
            <StatusChip status={s.status} />
            <button
              className="text-xs text-neutral-400 hover:text-red-600"
              onClick={() => {
                if (confirm(`Delete "${s.title}"? Generated items lose their citations.`)) {
                  remove.mutate(s.id);
                }
              }}
            >
              Delete
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatusChip({ status }: { status: string }) {
  const cls =
    status === "ready"
      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
      : status === "failed"
        ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
        : "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300";
  return <span className={`chip ${cls}`}>{status}</span>;
}
