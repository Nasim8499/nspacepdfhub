import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, CircleDashed, Lock, RefreshCw, Sun, Moon, Smartphone } from "lucide-react";
import { PageHeader } from "@/components/studio/AppShell";
import { McpSettings } from "@/components/studio/McpSettings";
import { getProviderStatus } from "@/lib/providers.functions";
import { loadProvider, saveProvider, type ProviderId } from "@/lib/studio-store";
import { useSession } from "@/hooks/use-session";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { pageHead } from "@/lib/metadata";
export const Route = createFileRoute("/settings")({head: () => pageHead("Settings", "Secure provider configuration, appearance and installation settings for Studio."), component: SettingsPage});
function Status({ok, checking}: {ok: boolean; checking?: boolean}) {return <span className={`flex shrink-0 items-center gap-1 text-xs ${ok ? "text-success" : "text-muted-foreground"}`}>{ok ? <CheckCircle2 size={13}/> : <CircleDashed size={13}/>} {checking ? "Checking…" : ok ? "Secrets configured" : "Setup required"}</span>;}
function SettingsPage() {
 const {data: st, isFetching, refetch} = useQuery({queryKey:["provider-status"],queryFn:()=>getProviderStatus()});
 const [provider,setProvider] = useState<ProviderId>("lovable");
 const [dark,setDark] = useState(false);
 const {session} = useSession();
 useEffect(()=>{setProvider(loadProvider());setDark(localStorage.getItem("studio-theme")==="dark");},[]);
 const choose = (p: ProviderId) => {setProvider(p);saveProvider(p);toast.success("AI provider updated");};
 const options = [{id:"lovable" as const,name:"Lovable AI",ok:!!st?.lovable,desc:"Default · PDF and image understanding",fields:[]}, {id:"gemini" as const,name:"Google Gemini",ok:!!st?.gemini,desc:`${st?.geminiModel || "gemini-2.5-flash"} · PDFs use extracted text`,fields:["GEMINI_API_KEY","GEMINI_MODEL (optional)"]}, {id:"custom" as const,name:"Custom API provider",ok:!!st?.custom,desc:"OpenAI-compatible chat · PDFs use extracted text",fields:["CUSTOM_AI_BASE_URL","CUSTOM_AI_MODEL","CUSTOM_AI_API_KEY"]}];
 return <div className="mx-auto max-w-3xl px-5 py-8"><PageHeader title="Settings" subtitle="Make Studio yours."/>
 <section className="mb-8 border-b pb-6"><h2 className="mb-4 font-semibold">Appearance</h2><div className="flex gap-2">{[{label:"Light",icon:Sun,dark:false},{label:"Dark",icon:Moon,dark:true}].map(t=><Button key={t.label} variant={dark===t.dark?"default":"outline"} className="rounded-full" aria-pressed={dark===t.dark} onClick={()=>{setDark(t.dark);document.documentElement.classList.toggle("dark",t.dark);localStorage.setItem("studio-theme",t.dark?"dark":"light");}}><t.icon size={16}/>{t.label}</Button>)}</div></section>
 <section className="mb-8 border-b pb-6"><h2 className="mb-3 font-semibold">Account</h2><div className="flex items-center justify-between gap-3 text-sm"><span className="min-w-0 truncate text-muted-foreground">{session ? session.user.email : "Not signed in"}</span>{session ? <Button size="sm" variant="secondary" onClick={()=>void supabase.auth.signOut()}>Sign out</Button> : <Button asChild size="sm"><Link to="/auth">Sign in</Link></Button>}</div></section>
 <McpSettings/>
 <section><div className="mb-4 flex justify-between gap-2"><h2 className="font-semibold">AI provider</h2><Button variant="ghost" size="sm" disabled={isFetching} onClick={()=>void refetch().then(()=>toast.info("Configuration refreshed. A saved key does not guarantee provider access."))}><RefreshCw size={14}/> Check configuration</Button></div><div className="space-y-3">{options.map(o=><div key={o.id} className={`rounded-lg border bg-card p-4 ${provider===o.id?"border-primary":""}`}><div className="flex flex-wrap items-center justify-between gap-3"><label className="flex cursor-pointer items-center gap-3 font-medium"><input type="radio" name="provider" checked={provider===o.id} onChange={()=>choose(o.id)} className="h-4 w-4 accent-primary"/>{o.name}</label><Status ok={o.ok} checking={isFetching}/></div><p className="mt-2 text-sm text-muted-foreground">{o.desc}</p>{o.fields.length>0&&<div className="mt-4 grid gap-3 sm:grid-cols-2">{o.fields.map(f=><label key={f} className="min-w-0 text-xs text-muted-foreground">{f.includes("KEY")?"API key":f.includes("BASE")?"Endpoint / base URL":"Model"}<Input type={f.includes("KEY")?"password":"text"} readOnly value={f.includes("KEY") ? (o.ok?"configured":"") : f.includes("MODEL") ? (o.id==="gemini"?st?.geminiModel:st?.customModel)||"" : ""} placeholder={f.includes("KEY") ? "Not shown in this app" : "Set in Project Settings → Secrets"} className="mt-1" aria-label={`${o.name} ${f}`}/></label>)}</div>}{o.fields.length>0&&<p className="mt-3 break-words text-xs text-muted-foreground">Project Settings → Secrets: {o.fields.join(", ")}</p>}</div>)}</div>
 <div className="mt-3 rounded-lg border bg-card p-4"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-medium">Browser Use agent</h3><Status ok={!!st?.browserUse} checking={isFetching}/></div><label className="mt-3 block text-xs text-muted-foreground">API key<Input type="password" readOnly value={st?.browserUse?"configured":""} placeholder="Not shown in this app" className="mt-1" aria-label="Browser Use API key"/></label><p className="mt-3 text-sm text-muted-foreground">Save BROWSER_USE_API_KEY in Project Settings → Secrets. Browser automation is unavailable until a supported endpoint and workflow are connected. This is not a document-chat provider.</p></div>
 <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground"><Lock size={15} className="shrink-0"/>Keys can only be added, replaced or removed in Project Settings → Secrets. They are never revealed here or stored in this browser. Configuration status checks saved secrets, not a live provider connection.</p></section>
 <section className="mt-8 border-t pt-6"><h2 className="mb-3 flex items-center gap-2 font-semibold"><Smartphone size={18}/>Install Studio</h2><p className="text-sm text-muted-foreground">On iPhone or iPad, open the published app in Safari → Share → Add to Home Screen. On Android, use Chrome’s Install app menu. Offline access is available after visiting pages in the published app; AI still needs internet. Installation and offline caching are disabled in this preview.</p></section>
 </div>;
}
