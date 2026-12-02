import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { UploadCloud, Cloud, Loader2, MessagesSquare, History, FileSearch } from "lucide-react";
import { loadPdfjs } from "@/lib/pdf-editor/pdfjs";
import { exportEditedPdf } from "@/lib/pdf-editor/export";
import { loadSession, saveSession, clearSession } from "@/lib/pdf-editor/autosave";
import { saveVersion, type PdfVersion } from "@/lib/pdf-editor/versions";
import { HistoryDrawer } from "./HistoryDrawer";
import { AnalysisPanel } from "@/components/studio/AnalysisPanel";
import type { Annotation, PageState, Tool } from "@/lib/pdf-editor/types";
import { Toolbar } from "./Toolbar";
import { PageThumbnails } from "./PageThumbnails";
import { PageView } from "./PageView";
import { AskPanel } from "./AskPanel";

export function PdfEditor({ initialFile }: { initialFile?: File | null } = {}) {
  const [pdf, setPdf] = useState<any>(null);
  const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [pages, setPages] = useState<PageState[]>([]);
  const [current, setCurrent] = useState(0);
  const [tool, setTool] = useState<Tool>("select");
  const [zoom, setZoom] = useState(1.2);
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [historyKey, setHistoryKey] = useState(0);
  const lastSnapshot = useRef<{ sig: string; at: number }>({ sig: "", at: 0 });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const openFile = useCallback(async (file: File) => {
    try {
      const bytes = await file.arrayBuffer();
      // Clone before pdfjs so pdf-lib can still read the original later.
      const forPdfjs = bytes.slice(0);
      const pdfjs = await loadPdfjs();
      const loading = pdfjs.getDocument({ data: forPdfjs });
      const doc = await loading.promise;
      const nextPages: PageState[] = [];
      for (let i = 0; i < doc.numPages; i++) {
        const page = await doc.getPage(i + 1);
        const vp = page.getViewport({ scale: 1, rotation: 0 });
        nextPages.push({
          originalIndex: i,
          rotation: 0,
          annotations: [],
          width: vp.width,
          height: vp.height,
        });
      }
      setPdf(doc);
      setPdfBytes(bytes);
      setPages(nextPages);
      setFileName(file.name);
      setCurrent(0);
      setSelectedAnnId(null);
      setTool("select");
      toast.success(`Opened ${file.name}`, { description: `${doc.numPages} page${doc.numPages === 1 ? "" : "s"}` });
    } catch (err) {
      console.error(err);
      toast.error("Could not open PDF", { description: (err as Error).message });
    }
  }, []);

  useEffect(() => { if (initialFile) void openFile(initialFile); }, [initialFile, openFile]);

  // Restore autosaved draft when no file was passed in.
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || initialFile) return;
    restored.current = true;
    loadSession().then(async (s) => {
      if (!s || pdfBytes) return;
      const pdfjs = await loadPdfjs();
      const doc = await pdfjs.getDocument({ data: s.bytes.slice(0) }).promise;
      setPdf(doc); setPdfBytes(s.bytes); setPages(s.pages); setFileName(s.fileName); setCurrent(Math.min(s.current, s.pages.length - 1));
      setSavedAt(new Date(s.savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      toast.success("Restored your last session", { description: s.fileName });
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  // Debounced autosave of bytes + every edit.
  useEffect(() => {
    if (!pdfBytes || !fileName) return;
    setSaveState("saving");
    const t = setTimeout(() => {
      saveSession({ fileName, bytes: pdfBytes, pages, current })
        .then(() => {
          setSaveState("saved");
          setSavedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
          // Snapshot a version when the edit signature changes, or at most once a minute for rotation/page moves.
          const sig = pages.map((pg) => `${pg.originalIndex}:${pg.rotation}:${pg.annotations.length}`).join("|");
          const now = Date.now();
          if (sig !== lastSnapshot.current.sig || now - lastSnapshot.current.at > 60_000) {
            lastSnapshot.current = { sig, at: now };
            saveVersion({ fileName, pages, current }).then(() => setHistoryKey((k) => k + 1)).catch(() => {});
          }
        })
        .catch(() => setSaveState("error"));
    }, 600);
    return () => clearTimeout(t);
  }, [pdfBytes, fileName, pages, current]);

  function onPickFile() {
    fileInputRef.current?.click();
  }

  function updatePage(i: number, updater: (p: PageState) => PageState) {
    setPages((prev) => prev.map((p, idx) => (idx === i ? updater(p) : p)));
  }

  function addAnnotation(a: Annotation) {
    updatePage(current, (p) => ({ ...p, annotations: [...p.annotations, a] }));
  }
  function updateAnnotation(id: string, patch: Partial<Annotation>) {
    updatePage(current, (p) => ({
      ...p,
      annotations: p.annotations.map((a) => (a.id === id ? ({ ...a, ...patch } as Annotation) : a)),
    }));
  }
  function deleteAnnotation(id: string) {
    updatePage(current, (p) => ({ ...p, annotations: p.annotations.filter((a) => a.id !== id) }));
    setSelectedAnnId(null);
  }

  function rotatePage(i: number) {
    updatePage(i, (p) => ({ ...p, rotation: (((p.rotation + 90) % 360) as 0 | 90 | 180 | 270) }));
  }
  function deletePage(i: number) {
    setPages((prev) => {
      const next = prev.filter((_, idx) => idx !== i);
      if (next.length === 0) toast.message("All pages removed — open another file to continue.");
      return next;
    });
    setCurrent((c) => Math.max(0, Math.min(c, pages.length - 2)));
  }

  async function onExport() {
    if (!pdfBytes || pages.length === 0) return;
    setExporting(true);
    try {
      const out = await exportEditedPdf(pdfBytes, pages);
      const blob = new Blob([out as any], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = (fileName?.replace(/\.pdf$/i, "") || "edited") + " (edited).pdf";
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
      toast.success("Exported edited PDF");
    } catch (err) {
      console.error(err);
      toast.error("Export failed", { description: (err as Error).message });
    } finally {
      setExporting(false);
    }
  }

  // Keyboard: delete selected annotation
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.key === "Delete" || e.key === "Backspace") && selectedAnnId) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        deleteAnnotation(selectedAnnId);
      }
      if (e.key === "Escape") setSelectedAnnId(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAnnId, current]);

  const currentPage = pages[current];

  return (
    <div className="h-full min-h-0 flex flex-col bg-background text-foreground">
      <AnalysisPanel
        open={checklistOpen}
        onClose={() => setChecklistOpen(false)}
        fileName={fileName || "document.pdf"}
        file={pdfBytes && fileName ? new File([pdfBytes], fileName, { type: "application/pdf" }) : null}
      />
      <HistoryDrawer
        open={historyOpen}
        refreshKey={historyKey}
        onClose={() => setHistoryOpen(false)}
        onRestore={(v: PdfVersion) => {
          setPages(v.pages.map((pg) => ({ ...pg, annotations: pg.annotations.map((a) => ({ ...a })) })));
          setCurrent(Math.min(v.current, v.pages.length - 1));
          setHistoryOpen(false);
          toast.success("Version restored", { description: `${v.label} · ${new Date(v.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` });
        }}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) openFile(f); e.target.value = ""; }}
      />
      <Toolbar
        fileName={fileName}
        tool={tool}
        onToolChange={setTool}
        zoom={zoom}
        onZoom={setZoom}
        onUpload={onPickFile}
        onExport={onExport}
        canExport={pages.length > 0}
        exporting={exporting}
      />
      {pdf && (
        <div className="flex shrink-0 items-center gap-3 border-b bg-background/80 px-3 py-1.5 text-xs text-muted-foreground backdrop-blur">
          <span className="flex items-center gap-1.5">
            {saveState === "saving" ? <Loader2 size={12} className="animate-spin" /> : <Cloud size={12} className={saveState === "error" ? "text-destructive" : "text-success"} />}
            {saveState === "saving" ? "Saving…" : saveState === "error" ? "Autosave failed — export to keep changes" : savedAt ? `All changes saved on this device · ${savedAt}` : "Autosave on"}
          </span>
          <button onClick={() => { void clearSession(); toast.success("Saved draft cleared"); }} className="hover:text-foreground">Discard draft</button>
          <button onClick={() => setChecklistOpen(true)} className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-foreground/5 px-3 py-1 font-medium transition hover:bg-foreground/10">
            <FileSearch size={13} /> Checklist
          </button>
          <button onClick={() => setHistoryOpen(true)} className="inline-flex items-center gap-1.5 rounded-full bg-foreground/5 px-3 py-1 font-medium transition hover:bg-foreground/10">
            <History size={13} /> History
          </button>
          <button onClick={() => setAskOpen((v) => !v)} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition ${askOpen ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary hover:bg-primary/20"}`}>
            <MessagesSquare size={13} /> Ask AI
          </button>
        </div>
      )}

      <div className="flex-1 flex overflow-hidden">
        {pages.length > 0 && pdf && (
          <PageThumbnails
            pdf={pdf}
            pages={pages}
            currentIndex={current}
            onReorder={setPages}
            onSelectPage={setCurrent}
            onRotatePage={rotatePage}
            onDeletePage={deletePage}
          />
        )}

        <main
          className="flex-1 overflow-auto bg-workspace"
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault(); setDragOver(false);
            const f = e.dataTransfer.files?.[0];
            if (f && f.type === "application/pdf") openFile(f);
          }}
        >
          {!pdf && (
            <div className="h-full flex items-center justify-center p-8">
              <button
                onClick={onPickFile}
                className={`w-full max-w-xl rounded-2xl border-2 border-dashed transition p-14 flex flex-col items-center gap-4 text-center ${
                  dragOver
                    ? "border-primary bg-primary/5"
                    : "border-white/20 hover:border-primary hover:bg-white/5"
                } text-foreground/90`}
              >
                <div className="w-16 h-16 rounded-2xl bg-primary text-primary-foreground grid place-items-center shadow-lg">
                  <UploadCloud size={32} />
                </div>
                <div>
                  <div className="text-xl font-semibold">Open a PDF to start editing</div>
                  <div className="text-sm text-muted-foreground mt-1">
                    Drop a file here or click to browse. Everything stays on your device.
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-muted-foreground">
                  <Feature label="Edit text" />
                  <Feature label="Add text & shapes" />
                  <Feature label="Whiteout" />
                  <Feature label="Reorder & rotate" />
                </div>
              </button>
            </div>
          )}

          {pdf && currentPage && (
            <div className="min-h-full flex items-start justify-center py-8 px-6">
              <PageView
                pdf={pdf}
                pageState={currentPage}
                pageIndex={current}
                zoom={zoom}
                tool={tool}
                selectedId={selectedAnnId}
                onSelect={setSelectedAnnId}
                onAddAnnotation={addAnnotation}
                onUpdateAnnotation={updateAnnotation}
                onDeleteAnnotation={deleteAnnotation}
              />
            </div>
          )}
        </main>

        {pdf && askOpen && (
          <div className="fixed inset-0 z-50 flex md:static md:z-auto">
            <AskPanel pdf={pdf} fileName={fileName || "document.pdf"} onClose={() => setAskOpen(false)} onJump={(n) => {
              const idx = pages.findIndex((p) => p.originalIndex === n - 1);
              if (idx >= 0) { setCurrent(idx); if (window.innerWidth < 768) setAskOpen(false); } else toast.message(`Page ${n} was removed from this edit`);
            }} />
          </div>
        )}
        {currentPage && !askOpen && (
          <div className="hidden lg:block">
            <RightPanel
              page={currentPage}
              selectedId={selectedAnnId}
              onChange={(id, patch) => updateAnnotation(id, patch)}
              onDelete={(id) => deleteAnnotation(id)}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function Feature({ label }: { label: string }) {
  return (
    <div className="px-2 py-1.5 rounded-md bg-card border border-border">{label}</div>
  );
}

function RightPanel({
  page, selectedId, onChange, onDelete,
}: {
  page: PageState;
  selectedId: string | null;
  onChange: (id: string, patch: Partial<Annotation>) => void;
  onDelete: (id: string) => void;
}) {
  const sel = useMemo(
    () => page.annotations.find((a) => a.id === selectedId) || null,
    [page.annotations, selectedId],
  );

  return (
    <aside className="w-64 shrink-0 bg-card border-l border-border overflow-y-auto">
      <div className="px-4 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide sticky top-0 bg-card z-10 border-b border-border">
        Properties
      </div>
      {!sel && (
        <div className="p-4 text-sm text-muted-foreground">
          Select an annotation to edit its properties.
          <div className="mt-3 text-xs">
            Tips
            <ul className="list-disc ml-4 mt-1 space-y-1">
              <li>Use <b>Edit text</b> then click a word to replace it.</li>
              <li>Use <b>Whiteout</b> to cover anything with white.</li>
              <li>Drag pages in the left panel to reorder.</li>
            </ul>
          </div>
        </div>
      )}
      {sel && (
        <div className="p-4 space-y-4 text-sm">
          <Row label="Type"><span className="capitalize">{sel.type}</span></Row>

          {sel.type === "text" && (
            <>
              <Row label="Size">
                <input
                  type="number" min={6} max={144}
                  value={sel.fontSize}
                  onChange={(e) => onChange(sel.id, { fontSize: Number(e.target.value) } as Partial<Annotation>)}
                  className="w-20 px-2 py-1 rounded border border-border bg-background"
                />
              </Row>
              <Row label="Color">
                <input type="color" value={sel.color}
                  onChange={(e) => onChange(sel.id, { color: e.target.value } as Partial<Annotation>)}
                  className="w-10 h-8 rounded border border-border"
                />
              </Row>
              <Row label="Background">
                <div className="flex items-center gap-2">
                  <input type="color" value={sel.bg || "#ffffff"}
                    onChange={(e) => onChange(sel.id, { bg: e.target.value } as Partial<Annotation>)}
                    className="w-10 h-8 rounded border border-border"
                  />
                  <label className="text-xs flex items-center gap-1">
                    <input type="checkbox" checked={!sel.bg}
                      onChange={(e) => onChange(sel.id, { bg: e.target.checked ? null : "#ffffff" } as Partial<Annotation>)}
                    /> None
                  </label>
                </div>
              </Row>
            </>
          )}

          {sel.type === "rect" && (
            <>
              <Row label="Fill">
                <div className="flex items-center gap-2">
                  <input type="color" value={sel.fill === "transparent" ? "#ffffff" : sel.fill}
                    onChange={(e) => onChange(sel.id, { fill: e.target.value } as Partial<Annotation>)}
                    className="w-10 h-8 rounded border border-border"
                  />
                  <label className="text-xs flex items-center gap-1">
                    <input type="checkbox" checked={sel.fill === "transparent"}
                      onChange={(e) => onChange(sel.id, { fill: e.target.checked ? "transparent" : "#ffffff" } as Partial<Annotation>)}
                    /> None
                  </label>
                </div>
              </Row>
              <Row label="Stroke">
                <input type="color" value={sel.stroke === "transparent" ? "#dc2626" : sel.stroke}
                  onChange={(e) => onChange(sel.id, { stroke: e.target.value } as Partial<Annotation>)}
                  className="w-10 h-8 rounded border border-border"
                />
              </Row>
              <Row label="Stroke width">
                <input type="number" min={0} max={20} value={sel.strokeWidth}
                  onChange={(e) => onChange(sel.id, { strokeWidth: Number(e.target.value) } as Partial<Annotation>)}
                  className="w-20 px-2 py-1 rounded border border-border bg-background"
                />
              </Row>
            </>
          )}

          {sel.type === "whiteout" && (
            <Row label="Color">
              <input type="color" value={sel.color}
                onChange={(e) => onChange(sel.id, { color: e.target.value } as Partial<Annotation>)}
                className="w-10 h-8 rounded border border-border"
              />
            </Row>
          )}

          <button
            onClick={() => onDelete(sel.id)}
            className="w-full mt-2 py-2 rounded bg-destructive text-destructive-foreground text-sm font-medium hover:opacity-90"
          >
            Delete annotation
          </button>
        </div>
      )}
    </aside>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div>{children}</div>
    </div>
  );
}
