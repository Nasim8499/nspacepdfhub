import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { FileText, Trash2, Sparkles, PenLine, Plus } from "lucide-react";
import { PageHeader } from "@/components/studio/AppShell";
import { useUpload } from "@/components/studio/useUpload";
import { deleteLibraryItem, listLibrary, type LibraryItem } from "@/lib/studio-store";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/library")({
  head: () => ({
    meta: [
      { title: "Library — Studio" },
      { name: "description", content: "Your PDFs, images and scans, stored privately on this device." },
      { property: "og:title", content: "Library — Studio" },
      { property: "og:description", content: "A private on-device document library." },
    ],
  }),
  component: LibraryPage,
});

const size = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.ceil(n / 1e3)} KB`);

function LibraryPage() {
  const [items, setItems] = useState<LibraryItem[] | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const refresh = () => listLibrary().then(setItems).catch(() => setItems([]));
  const { upload, busy } = useUpload(() => refresh());
  useEffect(() => { refresh(); }, []);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <PageHeader title="Library" subtitle="Stored only in this browser. Clearing site data removes them.">
        <Button onClick={() => input.current?.click()} disabled={busy} className="rounded-full"><Plus size={16} /> {busy ? "Adding…" : "Add files"}</Button>
      </PageHeader>
      <input ref={input} type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.txt" className="hidden" onChange={(e) => { if (e.target.files) upload(e.target.files); e.target.value = ""; }} />
      {items === null ? <p className="text-sm text-muted-foreground">Loading…</p> : items.length === 0 ? (
        <div className="glass rounded-3xl p-10 text-center text-muted-foreground">No files yet. Add a PDF or image to begin.</div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((f) => (
            <div key={f.id} className="glass flex gap-3 rounded-2xl p-3">
              <div className="grid h-24 w-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-card">
                {f.preview || f.mime.startsWith("image/") ? <img src={f.preview || f.dataUrl} alt="" className="h-full w-full object-cover" /> : <FileText className="text-muted-foreground" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{f.name}</div>
                <div className="text-xs text-muted-foreground">{size(f.size)}{f.pages ? ` · ${f.pages} pages` : ""}</div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {f.mime === "application/pdf" && <Button asChild size="sm" variant="secondary" className="rounded-full"><Link to="/editor" search={{ id: f.id }}><PenLine size={14} /> Edit</Link></Button>}
                  <Button asChild size="sm" variant="secondary" className="rounded-full"><Link to="/chat" search={{ id: f.id }}><Sparkles size={14} /> Ask AI</Link></Button>
                  <Button size="sm" variant="ghost" className="rounded-full text-destructive" aria-label={`Delete ${f.name}`} onClick={async () => { await deleteLibraryItem(f.id); toast.success("Removed"); refresh(); }}><Trash2 size={14} /></Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
