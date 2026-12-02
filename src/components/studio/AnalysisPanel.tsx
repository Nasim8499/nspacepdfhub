import { useState } from "react";
import { CheckCircle2, ClipboardCopy, Download, FileSearch, Loader2, X, CalendarClock, Scale, ListChecks, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { analyzeDocument, type DocumentAnalysis } from "@/lib/analysis.functions";
import { extractPdfText } from "@/lib/pdf-text";

type Props = {
  open: boolean;
  onClose: () => void;
  fileName: string;
  file: File | null;
  country?: string;
};

function analysisToMarkdown(name: string, a: DocumentAnalysis): string {
  const lines: string[] = [`# Document checklist — ${name}`, "", "## Executive summary", a.summary, "", "## Key dates & deadlines"];
  if (a.keyDates.length === 0) lines.push("_None found._");
  for (const d of a.keyDates) lines.push(`- ${d.label}: ${d.date}${d.page ? ` (page ${d.page})` : ""}${d.note ? ` — ${d.note}` : ""}`);
  lines.push("", "## Obligations & conditions");
  if (a.obligations.length === 0) lines.push("_None found._");
  for (const o of a.obligations) lines.push(`- ${o.item}${o.condition ? ` — ${o.condition}` : ""}${o.page ? ` (page ${o.page})` : ""}`);
  lines.push("", "## Action checklist");
  a.checklist.forEach((c, i) => lines.push(`${i + 1}. [ ] ${c.item}${c.why ? ` — ${c.why}` : ""}`));
  lines.push("", "_AI extraction from your document. Verify dates and requirements with the official authority before submitting._");
  return lines.join("\n");
}

async function downloadAnalysisPdf(name: string, a: DocumentAnalysis) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const width = 595.28;
  const height = 841.89;
  const margin = 48;
  let page = doc.addPage([width, height]);
  let y = height - margin;
  const wrap = (text: string, size: number, useBold = false) => {
    const active = useBold ? bold : font;
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let line = "";
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (active.widthOfTextAtSize(test, size) > width - margin * 2) { lines.push(line); line = word; } else line = test;
    }
    if (line) lines.push(line);
    return lines;
  };
  const write = (text: string, size = 10, opts: { bold?: boolean; color?: [number, number, number]; gap?: number } = {}) => {
    const color = opts.color ? rgb(...opts.color) : rgb(0.1, 0.1, 0.12);
    for (const line of wrap(text, size, opts.bold)) {
      if (y < margin + 24) { page = doc.addPage([width, height]); y = height - margin; }
      page.drawText(line, { x: margin, y, size, font: opts.bold ? bold : font, color });
      y -= size + 4;
    }
    y -= opts.gap ?? 4;
  };
  write(`Document checklist — ${name}`, 15, { bold: true, gap: 8 });
  write("Executive summary", 12, { bold: true });
  write(a.summary, 10, { gap: 10 });
  write("Key dates & deadlines", 12, { bold: true });
  if (a.keyDates.length === 0) write("None found.", 10);
  for (const d of a.keyDates) write(`• ${d.label}: ${d.date}${d.page ? ` (page ${d.page})` : ""}${d.note ? ` — ${d.note}` : ""}`, 10);
  y -= 6;
  write("Obligations & conditions", 12, { bold: true });
  if (a.obligations.length === 0) write("None found.", 10);
  for (const o of a.obligations) write(`• ${o.item}${o.condition ? ` — ${o.condition}` : ""}${o.page ? ` (page ${o.page})` : ""}`, 10);
  y -= 6;
  write("Action checklist", 12, { bold: true });
  a.checklist.forEach((c, i) => write(`${i + 1}. [ ] ${c.item}${c.why ? ` — ${c.why}` : ""}`, 10));
  y -= 8;
  write("AI extraction from your document. Verify dates and requirements with the official authority before submitting.", 8, { color: [0.45, 0.45, 0.5] });
  const bytes = await doc.save();
  const url = URL.createObjectURL(new Blob([bytes as unknown as BlobPart], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name.replace(/\.pdf$/i, "")}-checklist.pdf`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function AnalysisPanel({ open, onClose, fileName, file, country }: Props) {
  const [analysis, setAnalysis] = useState<DocumentAnalysis | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Record<number, boolean>>({});

  if (!open) return null;

  const run = async () => {
    if (!file) { toast.error("Open a PDF first"); return; }
    setBusy(true); setError(""); setAnalysis(null); setDone({});
    try {
      const text = await extractPdfText(file);
      if (!text.trim()) { setError("This PDF has no text layer (scanned). Use the AI chat, which can read page images."); return; }
      const result = await analyzeDocument({ data: { name: fileName, text, country } });
      if (!result.ok) setError(result.error);
      else setAnalysis(result.analysis);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analysis failed.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!analysis) return;
    await navigator.clipboard.writeText(analysisToMarkdown(fileName, analysis));
    toast.success("Checklist copied as Markdown");
  };

  const ticked = Object.values(done).filter(Boolean).length;

  return (
    <>
      <div onClick={onClose} className="fixed inset-0 z-40 bg-foreground/25 backdrop-blur-sm" />
      <aside aria-label="AI document checklist" className="glass fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-3xl md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[30rem] md:rounded-l-3xl md:rounded-tr-none">
        <div className="flex items-center justify-between px-5 py-4">
          <span className="flex items-center gap-2 font-semibold"><FileSearch size={17} /> AI checklist</span>
          <button aria-label="Close checklist" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full hover:bg-foreground/5"><X size={18} /></button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-auto px-5 pb-4">
          <p className="truncate text-xs text-muted-foreground">{fileName}</p>
          <Button className="w-full rounded-full" onClick={run} disabled={busy}>
            {busy ? <><Loader2 size={15} className="animate-spin" /> Reading the document…</> : analysis ? "Run again" : "Analyse this PDF"}
          </Button>

          {error && (
            <div className="flex items-start gap-2 rounded-2xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {error}
            </div>
          )}

          {analysis && (
            <div className="space-y-5">
              <section>
                <h3 className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Executive summary</h3>
                <p className="text-sm leading-relaxed">{analysis.summary}</p>
              </section>

              <section>
                <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><CalendarClock size={13} /> Key dates & deadlines</h3>
                {analysis.keyDates.length === 0 ? <p className="text-sm text-muted-foreground">None found.</p> : (
                  <ul className="space-y-1.5">
                    {analysis.keyDates.map((d, i) => (
                      <li key={i} className="rounded-xl border border-foreground/10 bg-background/60 p-2.5 text-sm">
                        <span className="font-medium">{d.date}</span> · {d.label}
                        {d.page ? <span className="ml-1 text-xs text-muted-foreground">p.{d.page}</span> : null}
                        {d.note && <span className="mt-0.5 block text-xs text-muted-foreground">{d.note}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section>
                <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><Scale size={13} /> Obligations & conditions</h3>
                {analysis.obligations.length === 0 ? <p className="text-sm text-muted-foreground">None found.</p> : (
                  <ul className="space-y-1.5">
                    {analysis.obligations.map((o, i) => (
                      <li key={i} className="rounded-xl border border-foreground/10 bg-background/60 p-2.5 text-sm">
                        {o.item}
                        {o.condition && <span className="mt-0.5 block text-xs text-muted-foreground">{o.condition}</span>}
                        {o.page ? <span className="text-xs text-muted-foreground"> p.{o.page}</span> : null}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section>
                <h3 className="mb-1.5 flex items-center justify-between gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <span className="flex items-center gap-1.5"><ListChecks size={13} /> Action checklist</span>
                  <span className="normal-case tracking-normal">{ticked}/{analysis.checklist.length} done</span>
                </h3>
                <ul className="space-y-1.5">
                  {analysis.checklist.map((c, i) => (
                    <li key={i}>
                      <button
                        onClick={() => setDone((prev) => ({ ...prev, [i]: !prev[i] }))}
                        className={`flex w-full items-start gap-2 rounded-xl border p-2.5 text-left text-sm transition ${done[i] ? "border-primary/30 bg-primary/5" : "border-foreground/10 bg-background/60 hover:bg-foreground/5"}`}
                      >
                        <CheckCircle2 size={16} className={`mt-0.5 shrink-0 ${done[i] ? "text-primary" : "text-muted-foreground/50"}`} />
                        <span className={done[i] ? "line-through opacity-60" : ""}>
                          {c.item}
                          {c.why && <span className="mt-0.5 block text-xs text-muted-foreground">{c.why}</span>}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>

              <div className="flex flex-wrap gap-2 pb-2">
                <Button variant="outline" size="sm" className="rounded-full" onClick={copy}><ClipboardCopy size={13} /> Copy checklist</Button>
                <Button variant="outline" size="sm" className="rounded-full" onClick={() => downloadAnalysisPdf(fileName, analysis)}><Download size={13} /> Download PDF</Button>
              </div>
              <p className="pb-2 text-[11px] leading-relaxed text-muted-foreground">Extracted from your file by AI. Confirm dates and requirements with the official authority before submitting anything.</p>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
