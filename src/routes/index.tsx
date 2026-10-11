import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { UploadCloud, PenLine, Sparkles, Library, Wand2, Smartphone, FileText, Image as ImageIcon } from "lucide-react";
import { useUpload } from "@/components/studio/useUpload";
import { listLibrary, type LibraryItem } from "@/lib/studio-store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Studio — AI PDF & document workspace" },
      { name: "description", content: "Open PDFs, images and scans, edit text in place, organize pages, and ask AI grounded questions about your documents." },
      { property: "og:title", content: "Studio — AI PDF & document workspace" },
      { property: "og:description", content: "Edit PDFs and analyze documents with AI in a clean, installable workspace." },
    ],
  }),
  component: Home,
});

function Home() {
  const nav = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [recent, setRecent] = useState<LibraryItem[]>([]);
  const [drag, setDrag] = useState(false);
  const refresh = () => listLibrary().then((l) => setRecent(l.slice(0, 6))).catch(() => {});
  const { upload, busy } = useUpload(() => refresh());
  useEffect(() => { refresh(); }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 md:py-12">
      <section className="mb-10">
        <p className="text-sm font-medium text-primary">Document workspace</p>
        <h1 className="mt-2 max-w-3xl text-4xl font-semibold tracking-tight md:text-5xl">Read, edit and understand any document.</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">PDFs, photos, screenshots and scans stay on this device. Send them to AI only when you ask a question.</p>
      </section>

      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}
        className={`glass flex w-full flex-col items-center gap-3 rounded-3xl border-2 border-dashed p-10 text-center transition ${drag ? "border-primary" : "border-border"}`}
      >
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary text-primary-foreground shadow"><UploadCloud /></span>
        <span className="text-lg font-semibold">{busy ? "Reading files…" : "Drop files or tap to upload"}</span>
        <span className="text-sm text-muted-foreground">PDF, PNG, JPG, WEBP, TXT · up to 20 MB each</span>
      </button>
      <input ref={input} type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.txt" className="hidden" onChange={(e) => { if (e.target.files) upload(e.target.files); e.target.value = ""; }} />

      <section className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { to: "/editor", icon: PenLine, t: "Edit a PDF", d: "Change text, add shapes, reorder pages" },
          { to: "/chat", icon: Sparkles, t: "Ask AI", d: "Summaries, extraction, layout analysis" },
          { to: "/library", icon: Library, t: "Library", d: "Files saved on this device" },
          { to: "/skills", icon: Wand2, t: "Skills", d: "Reusable instructions for AI" },
        ].map((c) => (
          <Link key={c.to} to={c.to} className="glass rounded-2xl p-5 transition hover:-translate-y-0.5">
            <c.icon className="text-primary" size={20} />
            <div className="mt-3 font-semibold">{c.t}</div>
            <div className="text-sm text-muted-foreground">{c.d}</div>
          </Link>
        ))}
      </section>

      <section className="mt-10">
        <h2 className="mb-3 text-lg font-semibold">Recent files</h2>
        {recent.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing yet — upload a file to get started.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {recent.map((f) => (
              <button key={f.id} onClick={() => nav({ to: f.mime === "application/pdf" ? "/editor" : "/chat", search: { id: f.id } })} className="glass overflow-hidden rounded-2xl text-left">
                <div className="grid aspect-[3/4] place-items-center bg-card">
                  {f.preview || f.mime.startsWith("image/") ? <img src={f.preview || f.dataUrl} alt="" className="h-full w-full object-cover" /> : f.mime === "application/pdf" ? <FileText className="text-muted-foreground" /> : <ImageIcon className="text-muted-foreground" />}
                </div>
                <div className="truncate px-3 py-2 text-xs font-medium">{f.name}</div>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="glass mt-10 flex items-start gap-3 rounded-2xl p-5 text-sm">
        <Smartphone className="mt-0.5 shrink-0 text-primary" size={18} />
        <div>
          <div className="font-semibold">Install on your phone</div>
          <p className="text-muted-foreground">iPhone/iPad: open the published site in Safari, tap Share, then “Add to Home Screen”. Android/Chrome: use the menu’s “Install app”. Installing works from the published site, not this preview.</p>
        </div>
      </section>
    </div>
  );
}
