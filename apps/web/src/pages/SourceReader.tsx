import { useEffect, useMemo, useRef } from "react";
import { useParams, useSearch } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api.js";
import { Markdown } from "../components/Markdown.js";

interface ContentResp {
  markdown: string;
  chunks: { id: string; charStart: number; charEnd: number; headingPath: string[] }[];
}

export function SourceReaderPage() {
  const { sourceId } = useParams({ from: "/app/library/$sourceId" });
  const search = useSearch({ from: "/app/library/$sourceId" });
  const highlightRef = useRef<HTMLDivElement>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["source-content", sourceId],
    queryFn: () => api.get<ContentResp>(`/api/sources/${sourceId}/content`),
    staleTime: Infinity,
  });

  const segments = useMemo(() => {
    if (!data) return null;
    const target = search.chunk ? data.chunks.find((c) => c.id === search.chunk) : undefined;
    if (!target) return { before: data.markdown, hl: "", after: "" };
    return {
      before: data.markdown.slice(0, target.charStart),
      hl: data.markdown.slice(target.charStart, target.charEnd),
      after: data.markdown.slice(target.charEnd),
    };
  }, [data, search.chunk]);

  useEffect(() => {
    if (segments?.hl && highlightRef.current) {
      highlightRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [segments?.hl]);

  const headings = useMemo(() => {
    if (!data) return [];
    const out: { text: string; level: number }[] = [];
    for (const line of data.markdown.split("\n")) {
      const m = line.match(/^(#{1,3})\s+(.*)/);
      if (m) out.push({ level: m[1]!.length, text: m[2]! });
    }
    return out.slice(0, 100);
  }, [data]);

  if (isLoading) return <div className="p-8 text-sm text-neutral-500">Loading source…</div>;
  if (!data || !segments) return <div className="p-8 text-sm text-neutral-500">No content.</div>;

  return (
    <div className="flex gap-6">
      <aside className="sticky top-16 hidden max-h-[80vh] w-56 shrink-0 overflow-y-auto text-xs lg:block">
        <div className="mb-2 font-semibold text-neutral-500">Contents</div>
        {headings.map((h, i) => (
          <div key={i} style={{ paddingLeft: (h.level - 1) * 10 }} className="truncate py-0.5 text-neutral-500">
            {h.text}
          </div>
        ))}
      </aside>
      <article className="min-w-0 flex-1">
        {segments.hl ? (
          <>
            <Markdown>{segments.before}</Markdown>
            <div
              ref={highlightRef}
              className="my-2 scroll-mt-16 rounded-md border-l-4 border-amber-400 bg-amber-50/60 p-3 dark:bg-amber-950/30"
            >
              <Markdown>{segments.hl}</Markdown>
            </div>
            <Markdown>{segments.after}</Markdown>
          </>
        ) : (
          <Markdown>{data.markdown}</Markdown>
        )}
      </article>
    </div>
  );
}
