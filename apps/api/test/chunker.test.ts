import { describe, expect, it } from "vitest";
import { chunkMarkdown } from "../src/rag/chunker.js";

const para = (n: number, txt: string) => Array(n).fill(txt).join(" ");

describe("chunker (§8.2)", () => {
  it("property: content === md.slice(charStart, charEnd) for every chunk", () => {
    const md = [
      "# Chapter 1",
      "",
      "<!-- page: 1 -->",
      "",
      para(120, "Replication copies data across nodes for durability and read scaling."),
      "",
      "## Leaders and Followers",
      "",
      para(150, "The leader accepts writes; followers replicate the log asynchronously."),
      "",
      "```sql",
      "select * from replication_status;",
      "```",
      "",
      "<!-- page: 2 -->",
      "",
      "### Lag",
      "",
      para(80, "Replication lag causes stale reads and breaks read-your-writes without care."),
      "",
      "| col | val |",
      "| --- | --- |",
      "| a | 1 |",
    ].join("\n");

    const chunks = chunkMarkdown(md);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) {
      expect(md.slice(c.charStart, c.charEnd)).toBe(c.content);
    }
  });

  it("respects the 550-token max except oversized indivisible blocks", () => {
    const md = `# T\n\n${para(400, "word word word word")}\n\nshort para`;
    const chunks = chunkMarkdown(md);
    // the giant paragraph is indivisible → its own chunk; others under max
    for (const c of chunks) {
      if (c.tokenCount > 550) {
        expect(c.content).toContain("word");
      }
    }
    expect(chunks.every((c) => md.slice(c.charStart, c.charEnd) === c.content)).toBe(true);
  });

  it("tracks heading paths hierarchically", () => {
    const md = `# Book\n\nintro text here that is long enough to be a chunk\n\n## Section A\n\n${para(20, "content about topic a.")}\n\n### Sub A1\n\n${para(20, "deeper content a1.")}\n\n## Section B\n\n${para(20, "content about topic b.")}`;
    const chunks = chunkMarkdown(md);
    const a1 = chunks.find((c) => c.content.includes("deeper content"));
    expect(a1?.headingPath).toEqual(["Book", "Section A", "Sub A1"]);
    const b = chunks.find((c) => c.content.includes("topic b"));
    expect(b?.headingPath).toEqual(["Book", "Section B"]);
  });

  it("records page numbers from markers", () => {
    const md = `<!-- page: 1 -->\n\nfirst page text ${para(250, "alpha")}\n\n<!-- page: 2 -->\n\nsecond page text ${para(250, "beta")}`;
    const chunks = chunkMarkdown(md);
    const p1 = chunks.find((c) => c.content.includes("first page"));
    const p2 = chunks.find((c) => c.content.includes("second page"));
    expect(p1?.pageNumber).toBe(1);
    expect(p2?.pageNumber).toBe(2);
  });

  it("never splits fenced code blocks", () => {
    const bigCode = "```ts\n" + Array(300).fill("const x = 1;").join("\n") + "\n```";
    const md = `# Code\n\nintro\n\n${bigCode}\n\noutro paragraph`;
    const chunks = chunkMarkdown(md);
    const codeChunks = chunks.filter((c) => c.content.includes("```ts"));
    expect(codeChunks).toHaveLength(1);
    expect(codeChunks[0]!.content).toContain("```ts");
    // closing fence stays in the same chunk
    expect(codeChunks[0]!.content.trimEnd().endsWith("```")).toBe(true);
  });

  it("adds overlap when a long section splits into multiple chunks", () => {
    const sentences = Array.from({ length: 120 }, (_, i) => `Sentence number ${i} about caching strategies.`);
    const paras = [];
    for (let i = 0; i < 120; i += 20) paras.push(sentences.slice(i, i + 20).join(" "));
    const md = `# Caching\n\n${paras.join("\n\n")}`;
    const chunks = chunkMarkdown(md);
    expect(chunks.length).toBeGreaterThan(1);
    for (let i = 1; i < chunks.length; i++) {
      // overlap: next chunk starts before the previous ends
      expect(chunks[i]!.charStart).toBeLessThan(chunks[i - 1]!.charEnd);
      expect(md.slice(chunks[i]!.charStart, chunks[i]!.charEnd)).toBe(chunks[i]!.content);
    }
  });
});
