import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Bot,
  CheckCircle2,
  Database,
  FileText,
  Lock,
  ShieldCheck,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/studio/AppShell";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/use-session";
import { pageHead } from "@/lib/metadata";
import {
  ALL_TOOL_IDS,
  MCP_TOOLS,
  addConnection,
  logActivity,
  type McpToolId,
} from "@/lib/mcp-store";

export const Route = createFileRoute("/consent")({
  validateSearch: (s: Record<string, unknown>) => ({
    client_name: typeof s.client_name === "string" ? s.client_name : undefined,
    redirect_uri: typeof s.redirect_uri === "string" ? s.redirect_uri : undefined,
    scopes: typeof s.scopes === "string" ? s.scopes : undefined,
  }),
  head: () =>
    pageHead(
      "Authorize an assistant",
      "Review the access an external AI assistant is requesting before connecting it to your Studio account.",
    ),
  component: ConsentPage,
});

const toolIcon = {
  list_documents: FileText,
  open_document: FileText,
  check_database: Database,
  list_skills: Wand2,
} as const;

function ConsentPage() {
  const { client_name, redirect_uri, scopes } = Route.useSearch();
  const navigate = useNavigate();
  const { session, ready } = useSession();
  const clientName = (client_name || "Claude Desktop").trim();

  const requested = useMemo<McpToolId[]>(() => {
    if (!scopes) return ALL_TOOL_IDS;
    const wanted = scopes.split(/[\s,]+/).filter(Boolean);
    const byScope = MCP_TOOLS.filter((t) => wanted.includes(t.scope) || wanted.includes(t.id)).map((t) => t.id);
    return byScope.length ? byScope : ALL_TOOL_IDS;
  }, [scopes]);

  const [granted, setGranted] = useState<McpToolId[]>(requested);
  const [approved, setApproved] = useState(false);

  const toggle = (id: McpToolId) =>
    setGranted((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

  const redirectHost = (() => {
    if (!redirect_uri) return null;
    try {
      return new URL(redirect_uri).host;
    } catch {
      return null;
    }
  })();

  function approve() {
    if (!session) {
      toast.info("Sign in to approve this connection");
      return;
    }
    const connection = addConnection({
      clientName,
      description: redirectHost
        ? `Approved for an assistant at ${redirectHost}.`
        : "Approved through Studio's MCP consent screen.",
      tools: granted,
    });
    logActivity({
      connectionId: connection.id,
      clientName: connection.clientName,
      action: "authorize",
      status: "success",
      detail: `Access approved for ${granted.length} tool${granted.length === 1 ? "" : "s"}.`,
    });
    setApproved(true);
    toast.success(`${connection.clientName} connected`);
    void navigate({ to: "/assistants" });
  }

  function deny() {
    toast.info("Access denied");
    void navigate({ to: "/assistants" });
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <PageHeader title="Authorize an assistant" subtitle="Model Context Protocol · read-only access" />

      <div className="glass overflow-hidden rounded-3xl">
        <div className="flex items-center gap-3 border-b bg-primary/[0.06] px-6 py-5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
            <Bot size={20} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-primary">Connection request</p>
            <h2 className="truncate text-lg font-semibold">{clientName}</h2>
          </div>
        </div>

        <div className="space-y-6 px-6 py-6">
          <p className="text-sm leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground">{clientName}</span> is asking to connect to your Studio
            account so it can read the documents you save to the cloud. Nothing is shared until you approve.
          </p>

          <div className="flex items-center justify-between gap-3 rounded-2xl border bg-card/70 px-4 py-3">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Signed in as</p>
              <p className="truncate text-sm font-medium">{session ? session.user.email : "Not signed in"}</p>
            </div>
            {!ready ? null : session ? (
              <span className="flex shrink-0 items-center gap-1 text-xs text-success">
                <CheckCircle2 size={14} /> Verified
              </span>
            ) : (
              <Button asChild size="sm" variant="secondary">
                <Link to="/auth">Sign in</Link>
              </Button>
            )}
          </div>

          <section>
            <h3 className="text-sm font-semibold">This assistant will be able to</h3>
            <div className="mt-3 space-y-2">
              {MCP_TOOLS.filter((t) => requested.includes(t.id)).map((tool) => {
                const Icon = toolIcon[tool.id];
                const on = granted.includes(tool.id);
                return (
                  <label
                    key={tool.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3 transition ${
                      on ? "border-primary/40 bg-primary/[0.05]" : "bg-card/50 opacity-80"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => toggle(tool.id)}
                      className="mt-1 h-4 w-4 accent-primary"
                    />
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-foreground/5 text-foreground">
                      <Icon size={16} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{tool.title}</span>
                      <span className="block text-xs leading-relaxed text-muted-foreground">{tool.description}</span>
                      <span className="mt-1 block text-[11px] text-muted-foreground">Data: {tool.data}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-dashed p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Lock size={15} className="text-muted-foreground" /> What it cannot access
            </h3>
            <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
              <li>• Files saved only in this browser (your Library and editor autosave)</li>
              <li>• Your account settings, API keys and sign-in details</li>
              <li>• Any ability to edit, delete or download your documents</li>
              <li>• GitHub sync or publishing — those stay under your control</li>
            </ul>
          </section>

          {redirectHost && (
            <p className="text-xs text-muted-foreground">
              After approval, {clientName} will continue at <span className="font-medium">{redirectHost}</span>.
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={deny} disabled={approved}>
              <X size={16} /> Deny
            </Button>
            <Button onClick={approve} disabled={!session || approved || granted.length === 0}>
              <ShieldCheck size={16} /> {approved ? "Approved" : "Approve access"}
            </Button>
          </div>
          {!session && ready && (
            <p className="text-center text-xs text-muted-foreground">
              Sign in to approve. You can{" "}
              <Link to="/auth" className="text-primary">
                sign in here
              </Link>
              .
            </p>
          )}
        </div>
      </div>

      <p className="mt-4 flex items-start justify-center gap-1.5 text-center text-[11px] text-muted-foreground">
        <Sparkles size={13} className="mt-0.5 shrink-0" />
        Connections and tool activity are recorded on this device. Revoke access anytime from Assistants.
      </p>
    </div>
  );
}
