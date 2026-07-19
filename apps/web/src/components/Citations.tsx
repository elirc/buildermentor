import { Link } from "@tanstack/react-router";
import type { Citation } from "@shipshape/shared";

function withHighlights(snippet: string, ranges: [number, number][]) {
  if (ranges.length === 0) return <>{snippet}</>;
  const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
  const parts: React.ReactNode[] = [];
  let pos = 0;
  sorted.forEach(([s, e], i) => {
    if (s > pos) parts.push(<span key={`t${i}`}>{snippet.slice(pos, s)}</span>);
    parts.push(
      <mark key={`h${i}`} className="hl">
        {snippet.slice(s, e)}
      </mark>,
    );
    pos = Math.max(pos, e);
  });
  if (pos < snippet.length) parts.push(<span key="tail">{snippet.slice(pos)}</span>);
  return <>{parts}</>;
}

export function CitationsPanel({ citations }: { citations: Citation[] }) {
  if (citations.length === 0) {
    return (
      <div className="mt-3 rounded-md border border-dashed border-neutral-300 p-3 text-sm text-neutral-500 dark:border-neutral-700">
        No coverage in your library for this concept.{" "}
        <Link to="/library" className="underline">Add a source</Link> to ground future review.
      </div>
    );
  }
  return (
    <div className="mt-3 space-y-2">
      <div className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
        Review the source
      </div>
      {citations.map((c) => (
        <div key={c.chunkId} className="rounded-md border border-neutral-200 p-3 text-sm dark:border-neutral-800">
          <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-neutral-500">
            <span className="font-medium text-neutral-700 dark:text-neutral-300">{c.sourceTitle}</span>
            {c.headingPath.length > 0 && <span>· {c.headingPath.join(" › ")}</span>}
            {c.pageNumber != null && <span>· p. {c.pageNumber}</span>}
            {c.related && (
              <span className="chip bg-neutral-200 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400">
                possibly related
              </span>
            )}
            <Link
              to="/library/$sourceId"
              params={{ sourceId: c.sourceId }}
              search={{ chunk: c.chunkId }}
              className="ml-auto underline"
            >
              Open in reader →
            </Link>
          </div>
          <div className="whitespace-pre-wrap text-neutral-700 dark:text-neutral-300">
            {withHighlights(c.snippet, c.highlightRanges)}
          </div>
        </div>
      ))}
    </div>
  );
}
