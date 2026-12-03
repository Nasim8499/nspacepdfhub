import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { MCP_TOOLS, type McpToolId } from "@/lib/mcp-store";
import { builtInSkills } from "@/lib/studio-types";

// A small, read-only Model Context Protocol server for Studio.
// Transport: HTTP POST with JSON-RPC 2.0. Auth: the account's Studio bearer
// token. Tools are read-only and only see the signed-in account's cloud data.

function bearer(request: Request): string {
  const header = request.headers.get("authorization") || "";
  return header.startsWith("Bearer ") ? header.slice(7).trim() : "";
}

const inputSchemas: Record<McpToolId, Record<string, unknown>> = {
  list_documents: {
    type: "object",
    properties: { limit: { type: "number", description: "Maximum documents to return (default 25)." } },
  },
  open_document: {
    type: "object",
    properties: { id: { type: "string", description: "Document id from list_documents." } },
    required: ["id"],
  },
  check_database: { type: "object", properties: {} },
  list_skills: { type: "object", properties: {} },
};

type PayloadFile = { name?: string; mime?: string; pages?: number; text?: string };
type Payload = { files?: PayloadFile[]; text?: string };

function filesOf(payload: unknown): PayloadFile[] {
  const p = (payload ?? {}) as Payload;
  return Array.isArray(p.files) ? p.files : [];
}

async function callTool(
  supabase: SupabaseClient<Database>,
  name: McpToolId,
  args: Record<string, unknown>,
): Promise<string> {
  switch (name) {
    case "list_documents": {
      const limit = Math.min(Math.max(Number(args.limit) || 25, 1), 100);
      const { data, error } = await supabase
        .from("studio_projects")
        .select("id,name,payload,updated_at")
        .order("updated_at", { ascending: false })
        .limit(limit);
      if (error) throw new Error(error.message);
      const documents = (data || []).map((row) => ({
        id: row.id,
        name: row.name,
        updatedAt: row.updated_at,
        files: filesOf(row.payload).map((f) => f.name).filter(Boolean),
      }));
      return JSON.stringify({ count: documents.length, documents }, null, 2);
    }
    case "open_document": {
      const id = String(args.id || "").trim();
      if (!id) throw new Error("Pass a document id from list_documents.");
      const { data, error } = await supabase
        .from("studio_projects")
        .select("id,name,payload,updated_at")
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) throw new Error("No document with that id was found in your account.");
      const files = filesOf(data.payload).map((f) => ({
        name: f.name,
        mime: f.mime,
        pages: f.pages,
        text: (f.text || "").slice(0, 20000),
      }));
      return JSON.stringify(
        { id: data.id, name: data.name, updatedAt: data.updated_at, files },
        null,
        2,
      );
    }
    case "check_database": {
      const started = Date.now();
      const { error } = await supabase
        .from("studio_projects")
        .select("id", { head: true, count: "exact" })
        .limit(1);
      if (error) throw new Error(`Database unavailable: ${error.message}`);
      return JSON.stringify({ connected: true, latencyMs: Date.now() - started });
    }
    case "list_skills": {
      return JSON.stringify(
        {
          count: builtInSkills.length,
          skills: builtInSkills.map((s) => ({ name: s.name, enabled: s.enabled, instruction: s.instruction })),
        },
        null,
        2,
      );
    }
    default:
      throw new Error(`Unknown tool: ${String(name)}`);
  }
}

// Public server metadata used by the availability probe. No account data.
export function handleMcpInfo() {
  return Response.json({
    name: "studio-mcp",
    protocolVersion: "2025-06-18",
    transport: "http-jsonrpc",
    authRequired: true,
    tools: MCP_TOOLS.map((t) => ({ name: t.id, description: t.description })),
  });
}

export async function handleMcp(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json(
      { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } },
      { status: 400 },
    );
  }

  const id = body.id ?? null;
  const method = typeof body.method === "string" ? body.method : "";
  const reply = (result: unknown) => Response.json({ jsonrpc: "2.0", id, result });
  const fail = (code: number, message: string) =>
    Response.json({ jsonrpc: "2.0", id, error: { code, message } });

  if (method === "initialize") {
    return reply({
      protocolVersion: "2025-06-18",
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: "studio-mcp", version: "1.0.0" },
    });
  }
  if (method === "ping") return reply({});

  const token = bearer(request);
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!token) return fail(-32001, "Sign in to Studio and approve this assistant first.");
  if (!url || !key) return fail(-32000, "Studio's database is not configured.");

  const supabase = createClient<Database>(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: auth, error } = await supabase.auth.getUser(token);
  if (error || !auth.user) return fail(-32001, "This connection is not authorized. Sign in again.");

  if (method === "tools/list") {
    return reply({
      tools: MCP_TOOLS.map((t) => ({
        name: t.id,
        description: t.description,
        inputSchema: inputSchemas[t.id],
      })),
    });
  }

  if (method === "tools/call") {
    const params = (body.params ?? {}) as { name?: string; arguments?: Record<string, unknown> };
    const name = params.name as McpToolId;
    const args = params.arguments ?? {};
    try {
      const text = await callTool(supabase, name, args);
      return reply({ content: [{ type: "text", text }], isError: false });
    } catch (e) {
      return reply({
        content: [{ type: "text", text: e instanceof Error ? e.message : "Tool failed." }],
        isError: true,
      });
    }
  }

  return fail(-32601, `Method not found: ${method || "(none)"}`);
}
