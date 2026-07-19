import fs from "node:fs";
import TurndownService from "turndown";
import { ApiError } from "../lib/errors.js";

export type SourceKind = "pdf" | "epub" | "docx" | "md" | "txt" | "url";

const turndown = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced" });

export function kindFromFilename(name: string): SourceKind {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  if (ext === "pdf") return "pdf";
  if (ext === "epub") return "epub";
  if (ext === "docx") return "docx";
  if (ext === "md" || ext === "markdown") return "md";
  if (ext === "txt") return "txt";
  throw new ApiError(400, "unsupported_type", `Unsupported file type: .${ext}`);
}

async function parsePdf(filePath: string): Promise<string> {
  const { default: pdfParse } = await import("pdf-parse/lib/pdf-parse.js");
  const buf = fs.readFileSync(filePath);
  const pages: string[] = [];
  try {
    await pdfParse(buf, {
      pagerender: async (pageData: {
        getTextContent: () => Promise<{ items: { str: string; transform: number[] }[] }>;
      }) => {
        const tc = await pageData.getTextContent();
        let lastY: number | null = null;
        let text = "";
        for (const item of tc.items) {
          const y = item.transform[5]!;
          if (lastY !== null && Math.abs(y - lastY) > 1) text += "\n";
          else if (text && !text.endsWith("\n")) text += " ";
          text += item.str;
          lastY = y;
        }
        pages.push(text);
        return text;
      },
    });
  } catch (err) {
    // fallback: unpdf
    try {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(new Uint8Array(buf));
      const { text } = await extractText(pdf, { mergePages: false });
      pages.length = 0;
      pages.push(...(Array.isArray(text) ? text : [text]));
    } catch {
      throw new ApiError(400, "parse_failed", `PDF parsing failed: ${(err as Error).message}`);
    }
  }
  const nonEmpty = pages.filter((p) => p.trim().length > 0);
  if (nonEmpty.length === 0) {
    throw new ApiError(
      400,
      "no_text_layer",
      "This PDF has no extractable text (likely scanned). OCR is out of scope — upload a text-based PDF.",
    );
  }
  return pages.map((p, i) => `<!-- page: ${i + 1} -->\n\n${p.trim()}`).join("\n\n");
}

async function parseDocx(filePath: string): Promise<string> {
  const mammoth = await import("mammoth");
  const { value: html } = await mammoth.convertToHtml({ path: filePath });
  return turndown.turndown(html);
}

async function parseEpub(filePath: string): Promise<string> {
  const { EPub } = await import("epub2");
  const epub = await EPub.createAsync(filePath);
  const parts: string[] = [];
  for (const item of epub.flow) {
    if (!item.id) continue;
    const html = await new Promise<string>((resolve, reject) => {
      epub.getChapter(item.id!, (err: Error | null, text?: string) =>
        err ? reject(err) : resolve(text ?? ""),
      );
    });
    if (html.trim()) parts.push(turndown.turndown(html));
  }
  if (parts.length === 0) throw new ApiError(400, "parse_failed", "EPUB contained no readable chapters");
  return parts.join("\n\n");
}

export async function fetchUrlToMarkdown(url: string): Promise<{ markdown: string; title: string }> {
  const resp = await fetch(url, {
    headers: { "User-Agent": "ShipShape/1.0 (personal study app)" },
    redirect: "follow",
    signal: AbortSignal.timeout(30_000),
  });
  if (!resp.ok) throw new ApiError(400, "fetch_failed", `Fetching URL failed: HTTP ${resp.status}`);
  const html = await resp.text();
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch?.[1]?.trim().replace(/\s+/g, " ") ?? url;
  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<nav[\s\S]*?<\/nav>/gi, "")
    .replace(/<footer[\s\S]*?<\/footer>/gi, "");
  const markdown = turndown.turndown(body);
  if (markdown.trim().length < 100) {
    throw new ApiError(400, "parse_failed", "URL yielded almost no text content");
  }
  return { markdown, title };
}

/** Extract a stored original file to markdown, per its kind. */
export async function extractToMarkdown(kind: SourceKind, filePath: string): Promise<string> {
  switch (kind) {
    case "pdf":
      return parsePdf(filePath);
    case "docx":
      return parseDocx(filePath);
    case "epub":
      return parseEpub(filePath);
    case "md":
    case "txt":
      return fs.readFileSync(filePath, "utf8");
    case "url":
      // url sources store the fetched markdown as the original
      return fs.readFileSync(filePath, "utf8");
  }
}
