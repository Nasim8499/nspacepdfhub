import { loadPdfjs } from "./pdf-editor/pdfjs";

/** Extracts page-marked text from a PDF in the browser. Returns "" when the PDF has no text layer. */
export async function extractPdfText(file: File, maxPages = 40): Promise<string> {
  const pdfjs = await loadPdfjs();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages = Math.min(doc.numPages, maxPages);
  const parts: string[] = [];
  for (let i = 1; i <= pages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const text = content.items.map((item) => ("str" in item ? item.str : "")).join(" ").replace(/\s+/g, " ").trim();
    parts.push(`--- page ${i} ---\n${text}`);
  }
  return parts.join("\n\n");
}
