import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Activity,
  Bot,
  CheckCircle2,
  Copy,
  Database,
  FileText,
  Plug,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
  XCircle,
} from "lucide-react";
import { PageHeader } from "@/components/studio/AppShell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useSession } from "@/hooks/use-session";
import { pageHead } from "@/lib/metadata";
import { checkDatabaseHealth } from "@/lib/health.functions";
import { listProjects } from "@/lib/studio.functions";
import { builtInSkills } from "@/lib/studio-types";
import { getMcpStatus } from "@/lib/mcp.functions";
import {
  MCP_TOOLS,
  clearActivity,
  forgetConnection,
  loadActivity,
  loadConnections,
  logActivity,
  relativeTime,
  revokeConnection,
  updateConnection,
  type McpActivity,
  type McpConnection,
  type McpToolId,
} from "@/lib/mcp-store";

export const Route = createFileRoute("/assistants")({
  head: () =>
    pageHead(
      "Authorized assistants",
      "Review, test and revoke the external AI assistants connected to your Studio account, and inspect their recent tool activity.",
    ),
  component: AssistantsPage,
});

const clientIcon = { claude: Sparkles, chatgpt: Bot, other: Plug } as const;
const toolIcon: Record<McpToolId, typeof FileText> = {
  list_documents: FileText,
  open_document: FileText,
  check_database: Database,
  list_skills: Wand2,
};

function AssistantsPage() {
  const { session, ready } = useSession();
  const { data: status } = useQuery({ queryKey: ["mcp-status"], queryFn: () => getMcpStatus() });
  const [connections, setConnections] = useState<McpConnection[]>([]);
  const [activity, setActivity] = useState<McpActivity[]>([]);
  const [testing, setTesting] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");

  const refresh = () => {
    setConnections(loadConnections());
    setActivity(loadActivity());
  };
  useEffect(() => {
    refresh();
    setOrigin(window.location.origin);
  }, []);

  const active = connections.filter((c) => c.status === "active");
  const revoked = connections.filter((c) => c.status === "revoked");

  async function runTest(connection: McpConnection) {
    if (testing) return;
    setTesting(connection.id);
    let projects: Awaited<ReturnType<typeof listProjects>> | null = null;
    try {
      projects = await listProjects();
    } catch {
      projects = null;
    }
    const results: { tool: McpToolId; ok: boolean; detail: string }[] = [];
    for (const tool of MCP_TOOLS.filter((t) => connection.tools.includes(t.id))) {
      try {
        if (tool.id === "list_documents") {
          if (!projects) throw new Error("Sign in to read cloud documents.");
          results.push({
            tool: tool.id,
            ok: true,
            detail: `Found ${projects.length} cloud document${projects.length === 1 ? "" : "s"}.`,
          });
        } else if (tool.id === "open_document") {
          if (!projects) throw new Error("Sign in to read cloud documents.");
          const first = projects[0];
          if (!first) throw new Error("No cloud documents to open yet.");
          const files = (first.payload as { files?: unknown[] } | null)?.files;
          results.push({
            tool: tool.id,
            ok: true,
            detail: `Read “${first.name}” (${Array.isArray(files) ? files.length : 0} file${Array.isArray(files) && files.length === 1 ? "" : "s"}).`,
          });
        } else if (tool.id === "check_database") {
          const health = await checkDatabaseHealth();
          results.push({
            tool: tool.id,
            ok: health.ok,
            detail: health.ok
              ? `Database online${health.latencyMs != null ? ` · ${health.latencyMs}ms` : ""}.`
              : health.message,
          });
        } else {
          results.push({
            tool: tool.id,
            ok: true,
            detail: `${builtInSkills.length} built-in skills available.`,
          });
        }
      } catch (e) {
        results.push({ tool: tool.id, ok: false, detail: e instanceof Error ? e.message : "Tool failed." });
      }
    }
    const stamp = new Date().toISOString();
    for (const r of results) {
      logActivity({
        connectionId: connection.id,
        clientName: connection.clientName,
        action: r.tool,
        status: r.ok ? "success" : "error",
        detail: r.detail,
        at: stamp,
      });
    }
    updateConnection(connection.id, { lastUsedAt: stamp });
    setTesting(null);
    refresh();
    const failed = results.filter((r) => !r.ok).length;
    if (failed) toast.warning(`${failed} tool${failed === 1 ? "" : "s"} reported an issue`);
    else toast.success(`Ran ${results.length} tool${results.length === 1 ? "" : "s"} for ${connection.clientName}`);
  }

  function revoke(connection: McpConnection) {
    revokeConnection(connection.id);
    logActivity({
      connectionId: connection.id,
      clientName: connection.clientName,
      action: "revoke",
      status: "success",
      detail: "Access revoked by the account owner.",
    });
    refresh();
    toast.success(`${connection.clientName} revoked`);
  }

  function forget(connection: McpConnection) {
    forgetConnection(connection.id);
    refresh();
  }

  function copyEndpoint() {
    const value = `${origin}/api/mcp`;
    void navigator.clipboard.writeText(value).then(
      () => toast.success("MCP endpoint copied"),
      () => toast.error("Could not copy"),
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <PageHeader title="Authorized assistants" subtitle="Read-only access to your Studio cloud data.">
        <div className="flex flex-wrap gap-2">
          <Button asChild className="rounded-full">
            <Link to="/consent" search={{ client_name: "Claude Desktop", redirect_uri: undefined, scopes: undefined }}>
              <Plus size={16} /> Connect Claude
            </Link>
          </Button>
          <Button asChild variant="outline" className="rounded-full">
            <Link to="/consent" search={{ client_name: "ChatGPT", redirect_uri: undefined, scopes: undefined }}>
              <Plus size={16} /> Connect ChatGPT
            </Link>
          </Button>
        </div>
      </PageHeader>

      {/* Server availability + account */}
      <section className="glass mb-6 rounded-3xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-primary/10 text-primary">
              <ShieldCheck size={19} />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-semibold">MCP server</h2>
                <Badge variant={status?.serverAvailable ? "default" : "secondary"}>
                  {status?.serverAvailable ? "Available" : "Unavailable"}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {status?.protocolVersion ? `Protocol ${status.protocolVersion} · ` : ""}Token authentication required
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <code className="max-w-[16rem] truncate rounded-lg bg-foreground/5 px-2.5 py-1.5 text-xs">{origin}/api/mcp</code>
            <Button size="icon" variant="ghost" aria-label="Copy MCP endpoint" onClick={copyEndpoint}>
              <Copy size={15} />
            </Button>
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border bg-card/60 p-3">
            <p className="text-xs text-muted-foreground">Account</p>
            <p className="mt-0.5 truncate text-sm font-medium">
              {!ready ? "Checking…" : session ? session.user.email : "Not signed in"}
            </p>
          </div>
          <div className="rounded-2xl border bg-card/60 p-3">
            <p className="text-xs text-muted-foreground">Active connections</p>
            <p className="mt-0.5 text-sm font-medium">{active.length}</p>
          </div>
          <div className="rounded-2xl border bg-card/60 p-3">
            <p className="text-xs text-muted-foreground">Tools exposed</p>
            <p className="mt-0.5 text-sm font-medium">{status?.tools.length ?? MCP_TOOLS.length} read-only</p>
          </div>
        </div>
      </section>

      {/* Connections */}
      <section className="mb-8">
        <h2 className="mb-3 flex items-center gap-2 font-semibold">
          <Plug size={17} /> Connections
        </h2>
        {connections.length === 0 ? (
          <div className="glass rounded-3xl p-8 text-center">
            <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary">
              <Bot size={22} />
            </span>
            <p className="font-medium">No assistants connected yet</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              Connect Claude, ChatGPT or another MCP client to let it read your saved cloud documents. You can revoke
              access at any time.
            </p>
            <Button asChild className="mt-4 rounded-full">
              <Link to="/consent" search={{ client_name: "Claude Desktop", redirect_uri: undefined, scopes: undefined }}>
                <Plus size={16} /> Connect an assistant
              </Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {[...active, ...revoked].map((connection) => {
              const Icon = clientIcon[connection.clientKind];
              const isActive = connection.status === "active";
              return (
                <div key={connection.id} className={`glass rounded-3xl p-4 ${isActive ? "" : "opacity-75"}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-foreground/5 text-foreground">
                        <Icon size={18} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate font-medium">{connection.clientName}</h3>
                          <Badge variant={isActive ? "default" : "secondary"}>
                            {isActive ? "Active" : "Revoked"}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Approved {new Date(connection.createdAt).toLocaleDateString()} · Last used{" "}
                          {relativeTime(connection.lastUsedAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {isActive && (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={!!testing}
                          onClick={() => void runTest(connection)}
                        >
                          <Activity size={14} className={testing === connection.id ? "animate-pulse" : ""} />
                          {testing === connection.id ? "Testing…" : "Run test"}
                        </Button>
                      )}
                      {isActive ? (
                        <Button size="sm" variant="ghost" className="text-destructive" onClick={() => revoke(connection)}>
                          <XCircle size={14} /> Revoke
                        </Button>
                      ) : (
                        <Button size="sm" variant="ghost" onClick={() => forget(connection)}>
                          <Trash2 size={14} /> Forget
                        </Button>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {MCP_TOOLS.filter((t) => connection.tools.includes(t.id)).map((t) => {
                      const ToolIcon = toolIcon[t.id];
                      return (
                        <span
                          key={t.id}
                          className="inline-flex items-center gap-1 rounded-full border bg-background/60 px-2.5 py-1 text-[11px] text-muted-foreground"
                        >
                          <ToolIcon size={11} /> {t.title}
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Activity */}
      <section>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold">
            <Activity size={17} /> Recent tool activity
          </h2>
          {activity.length > 0 && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                clearActivity();
                refresh();
              }}
            >
              <Trash2 size={13} /> Clear
            </Button>
          )}
        </div>
        {activity.length === 0 ? (
          <div className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            No tool activity yet. Use “Run test” on a connection to see the tools it can call.
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border bg-card">
            {activity.slice(0, 20).map((entry) => {
              const Icon =
                entry.action === "authorize"
                  ? ShieldCheck
                  : entry.action === "revoke"
                    ? XCircle
                    : toolIcon[entry.action as McpToolId] || Activity;
              const label =
                entry.action === "authorize"
                  ? "Connection approved"
                  : entry.action === "revoke"
                    ? "Connection revoked"
                    : MCP_TOOLS.find((t) => t.id === entry.action)?.title || entry.action;
              return (
                <div key={entry.id} className="flex items-start gap-3 border-b px-4 py-3 last:border-b-0">
                  <span
                    className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg ${
                      entry.status === "success" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
                    }`}
                  >
                    <Icon size={14} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      <span className="font-medium">{entry.clientName}</span>{" "}
                      <span className="text-muted-foreground">· {label}</span>
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{entry.detail}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 text-[11px] text-muted-foreground">
                    {entry.status === "success" ? (
                      <CheckCircle2 size={13} className="text-success" />
                    ) : (
                      <XCircle size={13} className="text-destructive" />
                    )}
                    {relativeTime(entry.at)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <p className="mt-6 flex items-start justify-center gap-1.5 text-center text-[11px] text-muted-foreground">
        <RefreshCw size={12} className="mt-0.5 shrink-0" />
        Activity is recorded on this device. The MCP endpoint only reads the signed-in account's cloud data.
      </p>
    </div>
  );
}
