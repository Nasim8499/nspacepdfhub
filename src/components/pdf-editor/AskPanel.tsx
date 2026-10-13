import { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { Send, Square, X, MessagesSquare } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type PageText = { page: number; text: string };

export function AskPanel({ pdf, fileName, onJump, onClose }: { pdf: any; fileName: string; onJump: (page: number) => void; onClose: () => void }) {
  const [pages, setPages] = useState<PageText[] | null>(null);
  const [input, setInput] = useState("");
  const pagesRef = useRef<PageText[]>([]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const out: PageText[] = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const tc = await (await pdf.getPage(i)).getTextContent();
        out.push({ page: i, text: tc.items.map((it: any) => it.str + (it.hasEOL ? "\n" : " ")).join("").trim() });
      }
      if (!cancelled) { pagesRef.current = out; setPages(out); }
    })();
    return () => { cancelled = true; };
  }, [pdf]);

  const transport = useMemo(() => new DefaultChatTransport({
    api: "/api/doc-qa",
    headers: async (): Promise<Record<string, string>> => {
      const { data } = await supabase.auth.getSession();
      return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
    },
    body: () => ({ fileName, pages: pagesRef.current }),
  }), [fileName]);
  const { messages, sendMessage, status, stop, error } = useChat({ transport });
  const busy = status === "submitted" || status === "streaming";
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, status]);

  let errMsg = error?.message; try { if (errMsg) errMsg = JSON.parse(errMsg).error || errMsg; } catch { /* plain */ }
  const textless = pages ? pages.filter((p) => !p.text).length : 0;

  return (
    <aside className="glass flex w-full shrink-0 flex-col border-l md:w-80 animate-in slide-in-from-right-4 fade-in duration-300">
      <div className="flex items-center gap-2 border-b px-4 py-3">
        <MessagesSquare size={16} className="text-primary" />
        <div className="min-w-0 flex-1"><div className="text-sm font-semibold">Ask this document</div><div className="truncate text-xs text-muted-foreground">Answers cite pages · Lovable AI</div></div>
        <button onClick={onClose} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full hover:bg-foreground/5"><X size={16} /></button>
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 text-sm">
        {!pages && <p className="text-muted-foreground">Reading pages…</p>}
        {pages && messages.length === 0 && (
          <div className="space-y-2 text-muted-foreground">
            <p>Ask anything about <b className="text-foreground">{fileName}</b>. Tap a citation to jump to that page.</p>
            {textless > 0 && <p className="text-xs">{textless} page(s) have no selectable text (likely scanned) and can't be cited.</p>}
            {["Summarize this document", "What are the key dates and deadlines?", "List all obligations and who owns them"].map((q) => (
              <button key={q} onClick={() => sendMessage({ text: q })} className="block w-full rounded-xl border bg-card px-3 py-2 text-left text-foreground transition hover:border-primary">{q}</button>
            ))}
          </div>
        )}
        {messages.map((m) => (
          <div key={m.id} className={`animate-in fade-in slide-in-from-bottom-1 duration-300 ${m.role === "user" ? "ml-8 rounded-2xl rounded-br-md bg-primary px-3 py-2 text-primary-foreground" : ""}`}>
            {m.parts.map((p, i) => p.type === "text" ? <Cited key={i} text={p.text} onJump={onJump} /> : null)}
          </div>
        ))}
        {status === "submitted" && <div className="animate-pulse text-muted-foreground">Reading the document…</div>}
        {errMsg && <p className="rounded-lg bg-destructive/10 p-3 text-destructive">{errMsg}</p>}
        <div ref={endRef} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); if (!input.trim() || !pages || busy) return; sendMessage({ text: input }); setInput(""); }} className="pb-safe flex gap-2 border-t p-3">
        <input value={input} onChange={(e) => setInput(e.target.value)} disabled={!pages} placeholder="Ask a question…" className="min-w-0 flex-1 rounded-full border bg-background px-4 py-2 text-sm outline-none focus:border-primary" />
        {busy
          ? <button type="button" onClick={stop} aria-label="Stop" className="grid h-10 w-10 place-items-center rounded-full bg-foreground text-background"><Square size={14} /></button>
          : <button type="submit" aria-label="Send" disabled={!input.trim() || !pages} className="grid h-10 w-10 place-items-center rounded-full bg-primary text-primary-foreground disabled:opacity-40"><Send size={15} /></button>}
      </form>
    </aside>
  );
}

function Cited({ text, onJump }: { text: string; onJump: (page: number) => void }) {
  const parts = text.split(/(\[p{1,2}\.\s*[\d,\s–-]+\])/g);
  return (
    <div className="whitespace-pre-wrap leading-relaxed">
      {parts.map((part, i) => {
        const m = part.match(/^\[p{1,2}\.\s*([\d,\s–-]+)\]$/);
        if (!m) return <span key={i}>{part.replace(/\*\*/g, "")}</span>;
        const nums = m[1].split(/[,\s–-]+/).filter(Boolean).map(Number);
        return <span key={i}>{nums.map((n) => <button key={n} onClick={() => onJump(n)} className="mx-0.5 rounded-md bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary hover:bg-primary/20">p.{n}</button>)}</span>;
      })}
    </div>
  );
}
