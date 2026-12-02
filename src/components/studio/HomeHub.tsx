import { Link } from "@tanstack/react-router";
import { FilePenLine, Sparkles, Globe2, Library, UploadCloud, X, FileText, ArrowRight } from "lucide-react";
import type { LibraryItem } from "@/lib/studio-store";

type Props = {
  onPickFiles: () => void;
  onDrop: (files: FileList) => void;
  picked: LibraryItem[];
  onRemove: (id: string) => void;
  onPrompt: (prompt: string) => void;
  busy: boolean;
};

const actions = [
  { to: "/editor", icon: FilePenLine, title: "Open PDF editor", line: "Click-to-edit, whiteout and text" },
  { to: "/chat", icon: Sparkles, title: "AI document intel", line: "Grounded answers with page citations" },
  { to: "/skills", icon: Globe2, title: "Visa & legal hub", line: "Country packets and embassy briefs" },
  { to: "/library", icon: Library, title: "Document library", line: "Cloud and offline, with rollback" },
] as const;

export function HomeHub({ onPickFiles, onDrop, picked, onRemove, onPrompt, busy }: Props) {
  return (
    <div className="mx-auto w-full max-w-xl space-y-4 pb-2">
      <section className="glass rounded-3xl p-5 text-center">
        <span className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-primary/10 text-primary"><Sparkles size={20} /></span>
        <h1 className="text-[22px] font-semibold leading-tight tracking-tight">Your intelligent document &amp; PDF studio</h1>
        <p className="mx-auto mt-1.5 max-w-sm text-[13px] leading-relaxed text-muted-foreground">
          Read, edit and verify documents privately. Files stay on this device unless you choose to send them to AI.
        </p>
      </section>

      <div className="grid grid-cols-2 gap-3">
        {actions.map((a) => (
          <Link
            key={a.to}
            to={a.to}
            className="glass press group flex flex-col gap-2 rounded-3xl p-4 text-left transition active:scale-[0.98]"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary"><a.icon size={17} /></span>
            <span className="text-[14px] font-semibold leading-tight">{a.title}</span>
            <span className="text-[11.5px] leading-snug text-muted-foreground">{a.line}</span>
            <ArrowRight size={14} className="mt-auto text-muted-foreground transition group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>

      <section
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files?.length) onDrop(e.dataTransfer.files); }}
        className="glass rounded-3xl border-dashed p-4"
      >
        <button onClick={onPickFiles} disabled={busy} className="flex w-full flex-col items-center gap-1.5 rounded-2xl px-2 py-4 transition active:scale-[0.99]">
          <UploadCloud size={22} className="text-primary" />
          <span className="text-[13.5px] font-medium">{busy ? "Reading files…" : "Drop a PDF, PNG or JPG here"}</span>
          <span className="text-[11px] text-muted-foreground">or tap to browse · up to 20 MB each</span>
        </button>
        {picked.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {picked.map((f) => (
              <div key={f.id} className="flex items-center gap-2 rounded-2xl border border-foreground/10 bg-background/60 p-1.5 pr-2 text-xs">
                {f.preview ? <img src={f.preview} alt="" className="h-9 w-7 rounded-md object-cover" /> : <FileText size={18} className="text-muted-foreground" />}
                <span className="max-w-28 truncate">{f.name}</span>
                <button aria-label={`Remove ${f.name}`} onClick={() => onRemove(f.id)} className="grid h-6 w-6 place-items-center rounded-full hover:bg-foreground/10"><X size={12} /></button>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-wrap justify-center gap-2">
        {[
          { label: "Summarise a document", prompt: "Summarise the attached document with page citations." },
          { label: "Find key dates", prompt: "List every key date and deadline in the attached document, with page numbers." },
          { label: "Check a visa checklist", prompt: "Build a document checklist for my destination country and check the attachment against it." },
        ].map((q) => (
          <button
            key={q.label}
            onClick={() => onPrompt(q.prompt)}
            className="rounded-full border border-foreground/10 bg-background/60 px-3 py-1.5 text-[12px] font-medium transition hover:border-primary/40 hover:text-primary active:scale-95"
          >
            {q.label}
          </button>
        ))}
      </div>
    </div>
  );
}
