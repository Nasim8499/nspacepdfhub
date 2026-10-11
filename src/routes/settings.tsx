import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, CircleDashed, Lock } from "lucide-react";
import { PageHeader } from "@/components/studio/AppShell";
import { getProviderStatus } from "@/lib/providers.functions";
import { loadProvider, saveProvider, type ProviderId } from "@/lib/studio-store";
import { useSession } from "@/hooks/use-session";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Studio" },
      { name: "description", content: "Choose your AI provider and see which connections are configured." },
      { property: "og:title", content: "Settings — Studio" },
      { property: "og:description", content: "AI provider and account settings." },
    ],
  }),
  component: SettingsPage,
});

function Status({ ok, label }: { ok: boolean; label?: string }) {
  return ok
    ? <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-xs text-success"><CheckCircle2 size={12} /> {label || "Connected"}</span>
    : <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground"><CircleDashed size={12} /> {label || "Not configured"}</span>;
}

function SettingsPage() {
  const { data: st, isLoading } = useQuery({ queryKey: ["provider-status"], queryFn: () => getProviderStatus() });
  const [provider, setProvider] = useState<ProviderId>("lovable");
  const { session } = useSession();
  useEffect(() => setProvider(loadProvider()), []);
  const choose = (p: ProviderId) => { setProvider(p); saveProvider(p); toast.success("AI provider updated"); };

  const options: { id: ProviderId; name: string; desc: string; ok: boolean; secrets: string[] }[] = [
    { id: "lovable", name: "Lovable AI (default)", desc: "Built in. Reads PDFs and images directly. No key needed.", ok: !!st?.lovable, secrets: [] },
    { id: "gemini", name: "Google Gemini", desc: `Uses your own Gemini key. Model: ${st?.geminiModel ?? "gemini-2.5-flash"}. PDFs are sent as extracted text; images as pictures.`, ok: !!st?.gemini, secrets: ["GEMINI_API_KEY", "GEMINI_MODEL (optional)"] },
    { id: "custom", name: "Custom OpenAI-compatible provider", desc: `Any endpoint that speaks the OpenAI chat format.${st?.customModel ? ` Model: ${st.customModel}.` : ""}`, ok: !!st?.custom, secrets: ["CUSTOM_AI_BASE_URL", "CUSTOM_AI_MODEL", "CUSTOM_AI_API_KEY"] },
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <PageHeader title="Settings" subtitle="Keys are never typed or stored in the browser. They live in your project's secure server secrets." />

      <section className="glass mb-6 rounded-2xl p-5">
        <div className="mb-1 font-semibold">Account</div>
        {session ? (
          <div className="flex items-center justify-between gap-3 text-sm"><span className="truncate text-muted-foreground">Signed in as {session.user.email}</span><Button variant="secondary" size="sm" className="rounded-full" onClick={() => supabase.auth.signOut()}>Sign out</Button></div>
        ) : (
          <div className="flex items-center justify-between gap-3 text-sm"><span className="text-muted-foreground">Sign in to use AI analysis.</span><Button asChild size="sm" className="rounded-full"><Link to="/auth">Sign in</Link></Button></div>
        )}
      </section>

      <h2 className="mb-3 font-semibold">AI provider</h2>
      <div className="space-y-2">
        {options.map((o) => (
          <button key={o.id} onClick={() => choose(o.id)} className={`glass w-full rounded-2xl p-4 text-left transition ${provider === o.id ? "ring-2 ring-primary" : ""}`}>
            <div className="flex items-center justify-between gap-2"><span className="font-medium">{o.name}</span>{isLoading ? <Status ok={false} label="Checking…" /> : <Status ok={o.ok} />}</div>
            <p className="mt-1 text-sm text-muted-foreground">{o.desc}</p>
            {!o.ok && o.secrets.length > 0 && <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground"><Lock size={12} /> Add in Project Settings → Secrets: {o.secrets.join(", ")}</p>}
          </button>
        ))}
      </div>

      <h2 className="mb-3 mt-8 font-semibold">Other connections</h2>
      <div className="glass rounded-2xl p-4">
        <div className="flex items-center justify-between gap-2"><span className="font-medium">Browser Use</span>{isLoading ? <Status ok={false} label="Checking…" /> : <Status ok={!!st?.browserUse} label={st?.browserUse ? "Key saved" : undefined} />}</div>
        <p className="mt-1 text-sm text-muted-foreground">Key slot for future web-automation features. Nothing in the app uses it yet. Secret name: BROWSER_USE_API_KEY.</p>
      </div>
    </div>
  );
}
