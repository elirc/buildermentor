// Heading-aware chunker per §8.2. Chunk content is ALWAYS an exact contiguous
// slice of the source markdown: md.slice(charStart, charEnd) === content.

export interface Chunk {
  content: string;
  headingPath: string[];
  pageNumber: number | null;
  charStart: number;
  charEnd: number;
  tokenCount: number;
}

const TARGET_TOKENS = 400;
const MAX_TOKENS = 550;
const OVERLAP_TOKENS = 60;

const tokens = (s: string) => Math.ceil(s.length / 4);

interface Block {
  start: number;
  end: number;
  kind: "heading" | "code" | "table" | "para" | "page";
  headingLevel?: number;
  headingText?: string;
  pageNumber?: number;
}

/** Split markdown into blocks with exact offsets. */
export function parseBlocks(md: string): Block[] {
  const blocks: Block[] = [];
  const lines = md.split("\n");
  let pos = 0;
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    const lineStart = pos;
    const advance = () => {
      pos += lines[i]!.length + 1;
      i++;
    };

    if (/^\s*$/.test(line)) {
      advance();
      continue;
    }

    const pageM = line.match(/^<!--\s*page:\s*(\d+)\s*-->/);
    if (pageM) {
      blocks.push({ start: lineStart, end: lineStart + line.length, kind: "page", pageNumber: Number(pageM[1]) });
      advance();
      continue;
    }

    const headM = line.match(/^(#{1,6})\s+(.*)/);
    if (headM) {
      blocks.push({
        start: lineStart,
        end: lineStart + line.length,
        kind: "heading",
        headingLevel: headM[1]!.length,
        headingText: headM[2]!.trim(),
      });
      advance();
      continue;
    }

    if (/^```/.test(line)) {
      advance();
      while (i < lines.length && !/^```/.test(lines[i]!)) advance();
      if (i < lines.length) advance(); // closing fence
      blocks.push({ start: lineStart, end: Math.min(pos - 1, md.length), kind: "code" });
      continue;
    }

    if (/^\s*\|/.test(line)) {
      while (i < lines.length && /^\s*\|/.test(lines[i]!)) advance();
      blocks.push({ start: lineStart, end: Math.min(pos - 1, md.length), kind: "table" });
      continue;
    }

    // paragraph: until blank line, heading, fence, or table
    while (
      i < lines.length &&
      !/^\s*$/.test(lines[i]!) &&
      !/^(#{1,6})\s+/.test(lines[i]!) &&
      !/^```/.test(lines[i]!) &&
      !/^\s*\|/.test(lines[i]!) &&
      !/^<!--\s*page:/.test(lines[i]!)
    ) {
      advance();
    }
    blocks.push({ start: lineStart, end: Math.min(pos - 1, md.length), kind: "para" });
  }
  return blocks;
}

export function chunkMarkdown(md: string): Chunk[] {
  const blocks = parseBlocks(md);
  const chunks: Chunk[] = [];

  // page markers by position; a chunk's page = last marker at or before its start
  const pageMarkers = blocks
    .filter((b) => b.kind === "page")
    .map((b) => ({ pos: b.start, page: b.pageNumber! }));
  const pageAt = (pos: number): number | null => {
    let page: number | null = null;
    for (const m of pageMarkers) {
      if (m.pos <= pos) page = m.page;
      else break;
    }
    return page;
  };

  const headingStack: { level: number; text: string }[] = [];

  // current section accumulation
  let sectionBlocks: Block[] = [];
  let sectionHeading: string[] = [];

  const flushSection = () => {
    if (sectionBlocks.length === 0) return;
    packSection(md, sectionBlocks, sectionHeading, pageAt, chunks);
    sectionBlocks = [];
  };

  for (const b of blocks) {
    if (b.kind === "page") continue;
    if (b.kind === "heading" && b.headingLevel! <= 3) {
      flushSection();
      while (headingStack.length && headingStack[headingStack.length - 1]!.level >= b.headingLevel!) {
        headingStack.pop();
      }
      headingStack.push({ level: b.headingLevel!, text: b.headingText! });
      sectionHeading = headingStack.map((h) => h.text);
      continue;
    }
    if (sectionBlocks.length === 0) {
      sectionHeading = headingStack.map((h) => h.text);
    }
    sectionBlocks.push(b);
  }
  flushSection();
  return chunks;
}

function packSection(
  md: string,
  blocks: Block[],
  headingPath: string[],
  pageAt: (pos: number) => number | null,
  out: Chunk[],
) {
  let idx = 0;
  let prevEnd: number | null = null;

  while (idx < blocks.length) {
    const mainStart = blocks[idx]!.start; // first NEW content; page attribution uses this
    let start = mainStart;
    // 15% overlap within a section: back up ~60 tokens into the previous chunk
    if (prevEnd !== null) {
      const backedUp = Math.max(blocks[0]!.start, prevEnd - OVERLAP_TOKENS * 4);
      const ws = md.lastIndexOf("\n", prevEnd - 1);
      const snapped = md.indexOf(" ", backedUp);
      start = Math.min(prevEnd, Math.max(backedUp, 0));
      // snap forward to a word boundary to avoid mid-word starts
      if (snapped > 0 && snapped < prevEnd) start = Math.min(snapped + 1, prevEnd);
      if (ws > backedUp && ws < prevEnd) start = ws + 1;
      if (start >= blocks[idx]!.start) start = blocks[idx]!.start; // overlap collapsed
    }

    let end = blocks[idx]!.end;
    const firstOversized = tokens(md.slice(blocks[idx]!.start, blocks[idx]!.end)) > MAX_TOKENS;
    if (firstOversized) {
      // oversized code/table/para becomes its own chunk, never split
      start = blocks[idx]!.start;
      end = blocks[idx]!.end;
      idx++;
    } else {
      // greedily add blocks while under target
      while (idx + 1 < blocks.length) {
        const nextEnd = blocks[idx + 1]!.end;
        if (tokens(md.slice(start, nextEnd)) > TARGET_TOKENS) break;
        idx++;
      }
      end = blocks[idx]!.end;
      idx++;
    }

    const content = md.slice(start, end);
    if (content.trim().length === 0) continue;
    out.push({
      content,
      headingPath,
      pageNumber: pageAt(mainStart),
      charStart: start,
      charEnd: end,
      tokenCount: tokens(content),
    });
    prevEnd = end;
  }
}
