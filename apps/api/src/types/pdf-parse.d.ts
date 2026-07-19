declare module "pdf-parse/lib/pdf-parse.js" {
  interface PdfParseOptions {
    pagerender?: (pageData: {
      getTextContent: () => Promise<{ items: { str: string; transform: number[] }[] }>;
    }) => Promise<string>;
    max?: number;
  }
  interface PdfParseResult {
    numpages: number;
    text: string;
    info: Record<string, unknown>;
  }
  export default function pdfParse(buffer: Buffer, options?: PdfParseOptions): Promise<PdfParseResult>;
}
