// Model Context Protocol (MCP) connection registry for Studio.
//
// The registry records which external AI assistants a signed-in account has
// approved, which read-only tools they may call, and a local log of tool
// activity. Connections and activity are kept on this device (never sent to
// third parties) so the review and revoke screens work without a server table.

export type McpToolId = "list_documents" | "open_document" | "check_database" | "list_skills";
export type McpScope = "documents:read" | "database:read" | "skills:read";

export type McpTool = {
  id: McpToolId;
  title: string;
  description: string;
  scope: McpScope;
  data: string;
};

export const MCP_TOOLS: McpTool[] = [
  {
    id: "list_documents",
    title: "List saved documents",
    description: "See the names, dates and file counts of documents saved in your Studio cloud account.",
    scope: "documents:read",
    data: "Cloud document names and metadata",
  },
  {
    id: "open_document",
    title: "Open a saved document",
    description: "Read the text of one saved cloud document so the assistant can answer questions about it.",
    scope: "documents:read",
    data: "Cloud document text",
  },
  {
    id: "check_database",
    title: "Check the database connection",
    description: "Confirm Studio's cloud database is reachable and report how fast it answers.",
    scope: "database:read",
    data: "Connection status and latency only",
  },
  {
    id: "list_skills",
    title: "See built-in skills",
    description: "Read the reusable skill profiles that ship with Studio.",
    scope: "skills:read",
    data: "Built-in skill names and instructions",
  },
];

export const SCOPE_LABEL: Record<McpScope, string> = {
  "documents:read": "Read saved documents",
  "database:read": "Check database status",
  "skills:read": "Read built-in skills",
};

export const ALL_TOOL_IDS: McpToolId[] = MCP_TOOLS.map((t) => t.id);

export function toolsFor(ids: McpToolId[]): McpTool[] {
  return MCP_TOOLS.filter((t) => ids.includes(t.id));
}

export function scopesFor(ids: McpToolId[]): McpScope[] {
  return [...new Set(toolsFor(ids).map((t) => t.scope))];
}

export type McpClientKind = "claude" | "chatgpt" | "other";

export type McpConnection = {
  id: string;
  clientName: string;
  clientKind: McpClientKind;
  description: string;
  tools: McpToolId[];
  status: "active" | "revoked";
  createdAt: string;
  lastUsedAt: string | null;
};

export type McpActivity = {
  id: string;
  connectionId: string;
  clientName: string;
  action: McpToolId | "authorize" | "revoke";
  status: "success" | "error";
  detail: string;
  at: string;
};

const CONN_KEY = "studio-mcp-connections-v1";
const ACT_KEY = "studio-mcp-activity-v1";
const MAX_ACTIVITY = 40;

export function detectClientKind(name: string): McpClientKind {
  const n = name.toLowerCase();
  if (n.includes("claude") || n.includes("anthropic")) return "claude";
  if (n.includes("chatgpt") || n.includes("openai") || n.includes("gpt")) return "chatgpt";
  return "other";
}

export function loadConnections(): McpConnection[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(CONN_KEY) || "[]") as McpConnection[];
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function saveConnections(list: McpConnection[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(CONN_KEY, JSON.stringify(list));
}

export function addConnection(input: {
  clientName: string;
  description?: string;
  tools: McpToolId[];
}): McpConnection {
  const connection: McpConnection = {
    id: crypto.randomUUID(),
    clientName: input.clientName.trim() || "An AI assistant",
    clientKind: detectClientKind(input.clientName),
    description: input.description?.trim() || "Connected through Studio's MCP consent screen.",
    tools: input.tools.length ? input.tools : ALL_TOOL_IDS,
    status: "active",
    createdAt: new Date().toISOString(),
    lastUsedAt: null,
  };
  const list = loadConnections();
  saveConnections([connection, ...list]);
  return connection;
}

export function updateConnection(id: string, patch: Partial<McpConnection>) {
  const list = loadConnections().map((c) => (c.id === id ? { ...c, ...patch } : c));
  saveConnections(list);
  return list;
}

export function revokeConnection(id: string) {
  return updateConnection(id, { status: "revoked" });
}

export function forgetConnection(id: string) {
  saveConnections(loadConnections().filter((c) => c.id !== id));
}

export function loadActivity(): McpActivity[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(ACT_KEY) || "[]") as McpActivity[];
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function logActivity(entry: Omit<McpActivity, "id" | "at"> & { at?: string }): McpActivity {
  const activity: McpActivity = {
    id: crypto.randomUUID(),
    at: entry.at || new Date().toISOString(),
    ...entry,
  };
  if (typeof window !== "undefined") {
    const next = [activity, ...loadActivity()].slice(0, MAX_ACTIVITY);
    localStorage.setItem(ACT_KEY, JSON.stringify(next));
  }
  return activity;
}

export function clearActivity() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(ACT_KEY);
}

export function relativeTime(iso: string | null): string {
  if (!iso) return "Never";
  const diff = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diff)) return "Unknown";
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString();
}
