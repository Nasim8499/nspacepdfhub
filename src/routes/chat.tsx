import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { toast } from "sonner";
import { Send, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { listLibrary, loadProvider, loadSkills, type LibraryItem } from "@/lib/studio-store";
import { MessageResponse } from "@/components/ai-elements/message";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/chat")({
  validateSearch: (s: Record<string, unknown>) => ({ id: typeof s.id === "string" ? s.id : undefined }),
  head: () => ({
    meta: [
      { title: "AI Document Chat — Studio" },
      { name: "description", content: "Ask grounded questions about your PDFs, images and scans." },
      { property: "og:title", content: "AI Document Chat — Studio" },
      { property: "og:description", content: "Grounded AI analysis of your documents." },
    ],
  }),
  component: ChatPage,
});

function ChatPage() {
  const { id } = Route.useSearch();
  const { session, ready } = useSession();
  const [lib, setLib] = useState<LibraryItem[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [text, setText] = useState("");
  useEffect(() => { listLibrary().then(setLib).catch(() => {}); }, []);
  useEffect(() => { if (id) setPicked([id]); }, [id]);

  const transport = useMemo(() => new DefaultChatTransport({
    api: "/api/studio",
    headers: async (): Promise<Record<string, string>> => {
      const { data } = await supabase.auth.getSession();
      return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
    },
  }), []);
  const { messages, sendMessage, status } = useChat({ transport, onError: (e) => {
    let msg = e.message; try { msg = JSON.parse(e.message).error || msg; } catch { /* plain text */ }
    toast.error("AI request failed", { description: msg });
  } });

  function send() {
    if (!text.trim()) return;
    const files = lib.filter((f) => picked.includes(f.id)).map((f) => ({ name: f.name, mime: f.mime, text: f.text?.slice(0, 200000), dataUrl: f.mime === "application/pdf" || f.mime.startsWith("image/") ? f.dataUrl : undefined }));
    const skills = loadSkills().filter((s) => s.enabled).map((s) => ({ name: s.name, instruction: s.instruction }));
    sendMessage({ text }, { body: { files, skills, provider: loadProvider() } });
    setText("");
  }

  if (ready && !session) return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="text-2xl font-semibold">Sign in to use AI</h1>
      <p className="mt-2 text-sm text-muted-foreground">Editing and the library work without an account. AI analysis needs one.</p>
      <Button asChild className="mt-6 rounded-full"><Link to="/auth">Sign in</Link></Button>
    </div>
  );

  const busy = status === "submitted" || status === "streaming";
  return (
    <div className="mx-auto flex h-full max-w-4xl flex-col px-4 py-4">
      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
        {lib.length === 0 && <span className="text-sm text-muted-foreground">No files yet — <Link to="/library" className="text-primary">add some to your library</Link>.</span>}
        {lib.map((f) => {
          const on = picked.includes(f.id);
          return <button key={f.id} onClick={() => setPicked(on ? picked.filter((x) => x !== f.id) : picked.length >= 5 ? (toast.error("Up to 5 files"), picked) : [...picked, f.id])} className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs ${on ? "border-primary bg-accent text-accent-foreground" : "border-border bg-card text-muted-foreground"}`}><FileText size={12} />{f.name}</button>;
        })}
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-auto">
        {messages.length === 0 && <div className="glass rounded-3xl p-8 text-center text-sm text-muted-foreground">Pick files above, then ask: “Summarize this”, “Extract the table on page 2”, “Describe the layout”.</div>}
        {messages.map((m) => (
          <div key={m.id} className={m.role === "user" ? "ml-auto max-w-[85%] rounded-2xl bg-foreground px-4 py-2 text-sm text-background" : "glass rounded-2xl px-4 py-3 text-sm"}>
            {m.parts.map((p, i) => p.type === "text" ? (m.role === "user" ? <span key={i}>{p.text}</span> : <MessageResponse key={i}>{p.text}</MessageResponse>) : null)}
          </div>
        ))}
        {status === "submitted" && <div className="text-sm text-muted-foreground">Reading your documents…</div>}
      </div>
      <form className="glass mt-3 flex items-end gap-2 rounded-3xl p-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} placeholder="Ask about your documents…" className="min-h-10 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0" onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <Button type="submit" size="icon" disabled={busy || !text.trim()} className="rounded-full" aria-label="Send"><Send size={16} /></Button>
      </form>
    </div>
  );
}
