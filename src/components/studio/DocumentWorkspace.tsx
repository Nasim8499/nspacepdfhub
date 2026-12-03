import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { toast } from "sonner";
import { FileStack, Upload, ArrowUpRight, FileText, ScanLine, LayoutTemplate, ListChecks, Plus, X, Copy, RotateCcw, Download, ShieldCheck, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { listLibrary, loadProvider, loadSkills, listThreads, putThread, deleteThread, type LibraryItem } from "@/lib/studio-store";
import type { StudioThread } from "@/lib/studio-types";
import { ACCEPT, download } from "@/lib/studio-files";
import { useUpload } from "./useUpload";
import { UploadQueue } from "./UploadQueue";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Message, MessageContent, MessageResponse, MessageActions, MessageAction } from "@/components/ai-elements/message";
import { Conversation, ConversationContent, ConversationScrollButton, messagesToMarkdown } from "@/components/ai-elements/conversation";
import { PromptInput, PromptInputTextarea, PromptInputFooter, PromptInputSubmit } from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { HomeHub } from "./HomeHub";

const tasks = [
  { icon: FileText, title: "Understand", prompt: "Summarize the attached documents. Cite filenames and page numbers. Highlight key details and uncertainties." },
  { icon: ScanLine, title: "Extract data", prompt: "Extract the text, fields and tables from these documents into Markdown and JSON. Cite pages and mark unreadable values." },
  { icon: LayoutTemplate, title: "Recreate layout", prompt: "Create a reviewable reconstruction brief for this reference: visible hierarchy, page dimensions, typography, spacing, colors, fields and tables. Include editable content and flag uncertain details for my review. Do not claim perfect cloning." },
  { icon: ListChecks, title: "Review a form", prompt: "Review this form for missing values and inconsistencies. Leave unknown fields as placeholders. Use only data I provide; do not invent official requirements." },
];

export function DocumentWorkspace({ initialId, minimal }: { initialId?: string; minimal?: boolean }) {
  const { session, ready } = useSession();
  const [lib, setLib] = useState<LibraryItem[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [provider, setProvider] = useState("lovable");
  const [skills, setSkills] = useState<string[]>([]);
  const [threads, setThreads] = useState<StudioThread[]>([]);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const refresh = () => listLibrary().then(setLib).catch(() => toast.error("Could not read your library"));
  const intake = useUpload(items => { void refresh(); setPicked(p => [...new Set([...p, ...items.map(f => f.id)])].slice(0, 5)); });
  useEffect(() => { void refresh(); setProvider(loadProvider()); setSkills(loadSkills().filter(s => s.enabled).map(s => s.name)); void listThreads().then(t => {setThreads(t); setHydrated(true);}); }, []);
  useEffect(() => { if (initialId) setPicked([initialId]); }, [initialId]);
  const transport = useMemo(() => new DefaultChatTransport({ api: "/api/studio", headers: async () => {
    const {data} = await supabase.auth.getSession();
    const headers: Record<string,string> = {};
    if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
    return headers;
  }}), []);
  const {messages, sendMessage, setMessages, status, stop, regenerate, error} = useChat({ transport, onError: e => { let msg = e.message; try {msg = JSON.parse(msg).error || msg;} catch {} toast.error("Analysis unavailable", {description: msg}); } });
  const busy = status === "submitted" || status === "streaming";
  useEffect(() => {
    if (!hydrated || !threadId || !messages.length || busy) return;
    const first = messages[0]?.parts.filter(p => p.type === "text").map(p => p.text).join("") || "Document analysis";
    const thread: StudioThread = {id: threadId, name: threads.find(t => t.id === threadId)?.name || first.slice(0, 50), messages, fileIds: picked, updatedAt: new Date().toISOString()};
    void putThread(thread).then(() => setThreads(t => [thread, ...t.filter(x => x.id !== threadId)])).catch(() => toast.error("Analysis could not be saved"));
  }, [messages, busy, threadId, hydrated]);
  function body() { return { files: lib.filter(f => picked.includes(f.id)).map(f => ({name: f.name, mime: f.mime, text: f.text?.slice(0,200000), dataUrl: f.mime === "application/pdf" || f.mime.startsWith("image/") ? f.dataUrl : undefined})), skills: loadSkills().filter(s => s.enabled).map(s => ({name: s.name, instruction: s.instruction})), provider: loadProvider() }; }
  async function send() {
    if (!text.trim() || busy) return;
    if (!session) {toast.info("Sign in to analyze your documents"); return;}
    if (!picked.length) {toast.info("Attach a document first"); return;}
    if (!threadId) setThreadId(crypto.randomUUID());
    const value = text; setText(""); await sendMessage({text: value}, {body: body()});
  }
  if (minimal) return <div className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col px-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
    <input ref={input} type="file" multiple accept={ACCEPT} className="hidden" aria-label="Upload documents" onChange={e => {if(e.target.files) void intake.upload(e.target.files); e.target.value = "";}} />
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-0.5 pb-4 pt-16" onDragOver={e => e.preventDefault()} onDrop={e => {e.preventDefault(); if (e.dataTransfer.files?.length) void intake.upload(e.dataTransfer.files);}}>
      {messages.length === 0 && !busy && (
        <HomeHub
          onPickFiles={() => input.current?.click()}
          onDrop={(files) => void intake.upload(files)}
          picked={lib.filter(f => picked.includes(f.id))}
          onRemove={(id) => setPicked(p => p.filter(x => x !== id))}
          onPrompt={(prompt) => setText(prompt)}
          busy={intake.busy}
        />
      )}
      {messages.length > 0 && <Conversation className="h-full"><ConversationContent>{messages.map(m => <Message key={m.id} from={m.role}><MessageContent className="group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground">{m.parts.map((p,i) => p.type === "text" ? m.role === "user" ? <span key={i} className="whitespace-pre-wrap">{p.text}</span> : <MessageResponse key={i}>{p.text}</MessageResponse> : null)}</MessageContent></Message>)}{status === "submitted" && <Shimmer>Reading…</Shimmer>}</ConversationContent><ConversationScrollButton /></Conversation>}
    </div>
    <div className="workspace-composer shrink-0 pb-2">
      {picked.length > 0 && <div className="mb-2 flex flex-wrap gap-2">{lib.filter(f => picked.includes(f.id)).map(f => <div key={f.id} className="flex items-center gap-1 rounded-full border bg-card px-3 py-1 text-xs"><span className="max-w-32 truncate">{f.name}</span><button aria-label={`Remove ${f.name}`} onClick={() => setPicked(p => p.filter(x => x !== f.id))}><X size={12}/></button></div>)}</div>}
      <PromptInput onSubmit={() => send()}><PromptInputTextarea value={text} onChange={e => setText(e.target.value)} placeholder="Ask anything about your documents…" /><PromptInputFooter><Button type="button" variant="ghost" size="icon" className="rounded-full" aria-label="Upload files" disabled={intake.busy} onClick={() => input.current?.click()}><Plus size={18}/></Button><PromptInputSubmit status={status} onStop={stop} disabled={!busy && (!text.trim() || intake.busy || !ready)} className="ml-auto h-10 w-10 rounded-full" /></PromptInputFooter></PromptInput>
      <UploadQueue queue={intake.queue} cancel={intake.cancel}/>
    </div>
  </div>;
  return <div className="mx-auto flex min-h-full max-w-5xl flex-col px-5 py-7 md:px-8 md:py-12" onDragOver={e => e.preventDefault()} onDrop={e => {e.preventDefault(); void intake.upload(e.dataTransfer.files);}}>
    <input ref={input} type="file" multiple accept={ACCEPT} className="hidden" aria-label="Upload documents" onChange={e => {if(e.target.files) void intake.upload(e.target.files); e.target.value = "";}} />
    <div className="mb-7 flex items-center justify-between gap-3"><span className="flex items-center gap-2 text-xs text-muted-foreground"><span className="h-2 w-2 rounded-full bg-success" /> Your private workspace</span><Button variant="ghost" size="sm" onClick={() => {stop(); setMessages([]); setThreadId(null); setText("");}}><Plus size={15} /> New chat</Button></div>
    {messages.length === 0 ? <>
      <section className="mb-8 text-center md:mb-10"><img src="/icons/studio-192.png" alt="Studio" className="mx-auto mb-5 h-14 w-14 rounded-2xl" /><h1 className="text-3xl font-semibold md:text-4xl">Your documents.<br /><span className="text-muted-foreground">A little more understood.</span></h1><p className="mt-4 text-sm text-muted-foreground">A space to read, refine, and make something new.</p></section>
    </> : <Conversation className="mb-5 min-h-[260px] max-h-[55dvh]"><ConversationContent>{messages.map(m => <Message key={m.id} from={m.role}><MessageContent className="group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground">{m.parts.map((p,i) => p.type === "text" ? m.role === "user" ? <span key={i} className="whitespace-pre-wrap">{p.text}</span> : <MessageResponse key={i}>{p.text}</MessageResponse> : null)}</MessageContent>{m.role === "assistant" && <MessageActions><MessageAction label="Copy answer" onClick={() => {void navigator.clipboard.writeText(m.parts.filter(p => p.type === "text").map(p => p.text).join("\n")).then(() => toast.success("Copied"));}}><Copy size={14}/></MessageAction><MessageAction label="Export answer" onClick={() => download(m.parts.filter(p => p.type === "text").map(p => p.text).join("\n"), "analysis.md", "text/markdown")}><Download size={14}/></MessageAction></MessageActions>}</Message>)}{status === "submitted" && <Shimmer>Reading your documents…</Shimmer>}</ConversationContent><ConversationScrollButton /></Conversation>}
    <div className="workspace-composer mx-auto w-full max-w-3xl">
      <div className="mb-3 flex flex-wrap gap-2">{lib.filter(f => picked.includes(f.id)).map(f => <div key={f.id} className="flex max-w-full items-center gap-2 rounded-lg border bg-card p-2 text-xs">{f.preview ? <img src={f.preview} alt="" className="h-10 w-8 rounded object-cover"/> : <FileText size={20}/>}<span className="max-w-36 truncate">{f.name}</span><Button variant="ghost" size="icon-sm" aria-label={`Remove attachment ${f.name}`} onClick={() => setPicked(p => p.filter(x => x !== f.id))}><X size={14}/></Button></div>)}</div>
      <PromptInput onSubmit={() => send()}><PromptInputTextarea value={text} onChange={e => setText(e.target.value)} placeholder="Ask anything about your documents…" /><PromptInputFooter><Button type="button" variant="secondary" size="sm" className="rounded-full" disabled={intake.busy} onClick={() => input.current?.click()}><Upload size={15}/> Upload files</Button><div className="ml-auto flex items-center gap-2"><Link to="/settings" className="hidden text-xs text-muted-foreground sm:block">{provider === "lovable" ? "Lovable AI" : provider === "gemini" ? "Gemini" : "Custom AI"}</Link><PromptInputSubmit status={status} onStop={stop} disabled={!busy && (!text.trim() || intake.busy || !ready)} className="h-10 w-10 rounded-full" /></div></PromptInputFooter></PromptInput>
      <UploadQueue queue={intake.queue} cancel={intake.cancel}/>
      <div className="mt-3 flex items-start justify-center gap-1.5 text-center text-[11px] text-muted-foreground"><ShieldCheck size={13} className="mt-0.5 shrink-0"/><span>Only selected files are sent to {provider === "lovable" ? "Lovable AI" : provider === "gemini" ? "Google Gemini" : "your custom provider"} when you submit. {provider !== "lovable" && "PDFs use extracted text only."}</span></div>
      {ready && !session && <p className="mt-3 text-center text-xs"><Link to="/auth" className="text-primary">Sign in for AI analysis</Link><span className="text-muted-foreground"> · Editing and local files need no account.</span></p>}
      {error && <div role="alert" className="mt-4 flex items-center justify-between gap-3 rounded-lg border p-3 text-sm"><span className="text-destructive">Analysis failed. Check your provider settings.</span><Button size="sm" variant="secondary" disabled={busy || !session} onClick={() => void regenerate({body: body()})}><RotateCcw size={14}/>Retry</Button></div>}
      {skills.length > 0 && messages.length > 0 && <p className="mt-3 text-xs text-muted-foreground">Skills used: {skills.join(" · ")}</p>}
      {messages.length > 0 && <Button variant="ghost" size="sm" className="mt-2" onClick={() => download(messagesToMarkdown(messages), "conversation.md", "text/markdown")}><Download size={14}/>Export conversation</Button>}
    </div>
    {messages.length === 0 && <div className="mx-auto mt-6 grid w-full max-w-3xl grid-cols-2 gap-2 sm:grid-cols-4">{tasks.map(t => <Button key={t.title} variant="outline" className="h-auto justify-start gap-2 rounded-lg px-3 py-3 text-xs" onClick={() => setText(t.prompt)}><t.icon size={16} className="shrink-0 text-primary"/>{t.title}</Button>)}</div>}
    {lib.length > 0 && <section className="mt-10 border-t pt-6"><div className="mb-4 flex justify-between"><h2 className="text-sm font-semibold">Your documents</h2><Link to="/library" className="flex items-center gap-1 text-xs text-muted-foreground">View library <ArrowUpRight size={13}/></Link></div><div className="grid grid-cols-2 gap-3 md:grid-cols-4">{lib.slice(0,8).map(f => <Button key={f.id} variant="outline" disabled={busy} className={`h-auto flex-col items-stretch rounded-lg p-3 text-left ${picked.includes(f.id) ? "border-primary bg-accent" : ""}`} onClick={() => setPicked(p => p.includes(f.id) ? p.filter(x=>x!==f.id) : p.length >= 5 ? (toast.info("Select up to five files"),p) : [...p,f.id])}><div className="flex h-24 items-center justify-center overflow-hidden rounded bg-muted">{f.preview ? <img src={f.preview} alt={`Preview of ${f.name}`} className="h-full w-full object-contain"/> : <FileStack className="text-muted-foreground"/>}</div><span className="mt-2 w-full truncate text-xs">{f.name}</span><span className="text-[10px] text-muted-foreground">{f.pages ? `${f.pages} pages` : `${Math.ceil(f.size/1024)} KB`} · {picked.includes(f.id) ? "Attached" : "Attach"}</span></Button>)}</div></section>}
    {threads.length > 0 && <section className="mt-8 border-t pt-5"><h2 className="mb-3 text-sm font-semibold">Recent conversations</h2>{threads.slice(0,6).map(t => <div key={t.id} className="flex items-center gap-2 border-b py-2"><Button variant="ghost" className="min-w-0 flex-1 justify-start truncate" disabled={busy} onClick={() => {setThreadId(t.id); setMessages(t.messages); setPicked(t.fileIds);}}>{t.name}</Button>{threadId === t.id && <Input aria-label="Conversation name" value={t.name} className="max-w-44" onChange={e => {const next = {...t,name:e.target.value}; setThreads(ts=>ts.map(x=>x.id===t.id?next:x)); void putThread(next);}}/>}<Button size="icon" variant="ghost" aria-label={`Delete conversation ${t.name}`} onClick={() => {void deleteThread(t.id).then(()=>setThreads(ts=>ts.filter(x=>x.id!==t.id))); if(t.id===threadId){stop();setMessages([]);setThreadId(null);}}}><Trash2 size={14}/></Button></div>)}</section>}
  </div>;
}
