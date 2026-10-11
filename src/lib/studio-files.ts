import { PDFDocument, StandardFonts } from "pdf-lib";
import { loadPdfjs } from "./pdf-editor/pdfjs";
import type { StudioFile } from "./studio-types";

export const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp,.txt,.docx";
export const MAX_SIZE = 20 * 1024 * 1024;
export const dataUrl = (blob: Blob) => new Promise<string>((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = () => reject(new Error("Could not read this file")); r.readAsDataURL(blob); });
export function download(data: BlobPart, name: string, mime: string) { const u = URL.createObjectURL(new Blob([data], { type: mime })); const a = document.createElement("a"); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); }
export async function imagePng(url: string) { const img = new Image(); img.src = url; await img.decode(); const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight; const ctx = c.getContext("2d"); if (!ctx) throw new Error("Image conversion unavailable"); ctx.drawImage(img, 0, 0); return { url: c.toDataURL("image/png"), width: c.width, height: c.height }; }
export async function readStudioFile(file: File, id: string): Promise<StudioFile> {
  if (!file.size) throw new Error("This file is empty");
  if (file.size > MAX_SIZE) throw new Error("Maximum file size is 20 MB");
  const ext = file.name.split(".").pop()?.toLowerCase();
  const mime = ({ pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", txt: "text/plain", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" } as Record<string, string>)[ext || ""];
  if (!mime) throw new Error("Unsupported format. Choose PDF, PNG, JPG, WEBP, TXT or DOCX.");
  const url = await dataUrl(file);
  const result: StudioFile = { id, name: file.name, size: file.size, mime, dataUrl: url, status: "ready" };
  if (mime === "application/pdf") {
    const pdfjs = await loadPdfjs(); const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    result.pages = doc.numPages; const text: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) { const page = await doc.getPage(i); const content = await page.getTextContent(); text.push(`[Page ${i}]\n` + content.items.map(item => "str" in item ? item.str : "").join(" ")); if (i === 1) { const vp = page.getViewport({ scale: 0.4 }); const c = document.createElement("canvas"); c.width = vp.width; c.height = vp.height; const ctx = c.getContext("2d"); if (ctx) { await page.render({ canvasContext: ctx, viewport: vp }).promise; result.preview = c.toDataURL("image/png"); } } }
    result.text = text.join("\n\n"); await doc.destroy();
  } else if (mime.startsWith("image/")) { const img = await imagePng(url); result.preview = img.url; }
  else if (ext === "txt") result.text = await file.text();
  else { const mammoth = await import("mammoth"); const parsed = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() }); result.text = parsed.value; if (!result.text.trim()) throw new Error("No readable text in this DOCX"); }
  return result;
}
export async function fileToPdf(file: StudioFile): Promise<File> {
  if (!file.dataUrl) throw new Error("File is not loaded");
  if (file.mime === "application/pdf") return new File([await (await fetch(file.dataUrl)).blob()], file.name, { type: "application/pdf" });
  const doc = await PDFDocument.create();
  if (file.mime.startsWith("image/")) { const img = await imagePng(file.dataUrl); const embed = await doc.embedPng(img.url); const w = 595; const h = Math.max(100, w * img.height / img.width); const p = doc.addPage([w, h]); p.drawImage(embed, { x: 0, y: 0, width: w, height: h }); }
  else { const font = await doc.embedFont(StandardFonts.Helvetica); let p = doc.addPage([595, 842]); let y = 790; const text = (file.text || "").replace(/[^\x20-\x7e\n]/g, "?"); for (const para of text.split("\n")) { const words = para.split(" "); let line = ""; for (const word of words) { if (font.widthOfTextAtSize(line + word, 12) > 490 && line) { if (y < 55) { p = doc.addPage([595, 842]); y = 790; } p.drawText(line, { x: 50, y, size: 12, font }); y -= 18; line = ""; } line += word + " "; } if (y < 55) { p = doc.addPage([595, 842]); y = 790; } p.drawText(line, { x: 50, y, size: 12, font }); y -= 18; } }
  return new File([await doc.save() as BlobPart], file.name.replace(/\.[^.]+$/, ".pdf"), { type: "application/pdf" });
}
export function pageRange(value: string, count: number): number[] {
  if (!value.trim()) return Array.from({ length: count }, (_, i) => i);
  const result = new Set<number>();
  for (const token of value.split(",")) { const m = token.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/); if (!m) throw new Error("Use page numbers such as 1, 3-5"); const from = Number(m[1]), to = Number(m[2] || m[1]); if (from < 1 || to > count || to < from) throw new Error(`Choose pages between 1 and ${count}`); for (let n = from; n <= to; n++) result.add(n - 1); }
  return [...result];
}