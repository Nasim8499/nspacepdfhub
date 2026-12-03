import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bot,
  CheckCircle2,
  CircleDashed,
  Cloud,
  Database,
  FileText,
  Lock,
  Plug,
  ShieldCheck,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useSession } from "@/hooks/use-session";
import { getMcpStatus } from "@/lib/mcp.functions";
import { loadConnections } from "@/lib/mcp-store";
import { useDbHealth } from "./DbHealth";

const accessible = [
  { icon: Cloud, label: "Cloud documents", detail: "Names, dates and text of documents saved to your account" },
  { icon: Database, label: "Database status", detail: "Whether Studio's cloud database is reachable" },
  { icon: Wand2, label: "Built-in skills", detail: "The reusable skill profiles that ship with Studio" },
];

function StatusLine({ ok, label, detail }: { ok: boolean; label: string; detail?: string }) {
  return (
    <div className="rounded-2xl border bg-card/60 p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-0.5 flex items-center gap-1.5 text-sm font-medium ${ok ? "text-foreground" : "text-muted-foreground"}`}>
        {ok ? <CheckCircle2 size={14} className="text-success" /> : <CircleDashed size={14} />}
        {detail || (ok ? "Available" : "Not available")}
      </p>
    </div>
  );
}

export function McpSettings() {
  const { data: status, isFetching } = useQuery({ queryKey: ["mcp-status"], queryFn: () => getMcpStatus() });
  const { session, ready } = useSession();
  const { data: db } = useDbHealth();
  const [activeCount, setActiveCount] = useState(0);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setActiveCount(loadConnections().filter((c) => c.status === "active").length);
    setOrigin(window.location.origin);
  }, []);

  const signedIn = Boolean(session);
  const dbOk = Boolean(db?.ok);

  return (
    <section className="mb-8 border-b pb-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-semibold">
            <ShieldCheck size={18} /> AI assistant connections
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Let Claude, ChatGPT or another MCP client read your saved cloud documents.
          </p>
        </div>
        <Button asChild size="sm" variant="secondary">
          <Link to="/assistants">
            <Plug size={14} /> Manage
          </Link>
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatusLine
          ok={Boolean(status?.serverAvailable)}
          label="MCP server"
          detail={isFetching ? "Checking…" : status?.serverAvailable ? "Available" : "Unavailable"}
        />
        <StatusLine
          ok={signedIn}
          label="Account authorization"
          detail={!ready ? "Checking…" : session ? session.user.email : "Sign in required"}
        />
        <StatusLine ok={dbOk} label="Cloud database" detail={db?.ok ? "Connected" : "Unavailable"} />
        <StatusLine ok={activeCount > 0} label="Active connections" detail={`${activeCount} connected`} />
      </div>

      <div className="mt-4 rounded-2xl border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium">Data accessible to connected assistants</p>
          <Badge variant="secondary">Read-only</Badge>
        </div>
        <ul className="mt-3 space-y-2">
          {accessible.map((row) => (
            <li key={row.label} className="flex items-start gap-2.5 text-sm">
              <row.icon size={15} className="mt-0.5 shrink-0 text-primary" />
              <span>
                <span className="font-medium">{row.label}</span>
                <span className="text-muted-foreground"> — {row.detail}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-foreground/[0.03] p-2.5 text-xs text-muted-foreground">
          <Lock size={13} className="mt-0.5 shrink-0" />
          Not accessible: files saved only in this browser, editor drafts, account settings and API keys. Assistants
          can never edit or delete your documents.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <code className="max-w-full truncate rounded-lg bg-foreground/5 px-2.5 py-1.5 text-xs">
            {origin}/api/mcp
          </code>
          <span className="text-xs text-muted-foreground">
            {status?.protocolVersion ? `MCP ${status.protocolVersion}` : "MCP endpoint"} · token auth
          </span>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button asChild size="sm" className="rounded-full">
          <Link to="/consent" search={{ client_name: "Claude Desktop", redirect_uri: undefined, scopes: undefined }}>
            <Bot size={14} /> Connect an assistant
          </Link>
        </Button>
        <Button asChild size="sm" variant="outline" className="rounded-full">
          <Link to="/assistants">
            <FileText size={14} /> Review connections &amp; activity
          </Link>
        </Button>
      </div>
    </section>
  );
}
