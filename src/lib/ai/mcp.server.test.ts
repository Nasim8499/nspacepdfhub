import { beforeEach, describe, expect, mock, test } from "bun:test";

// Integration tests for the read-only MCP endpoint (`/api/mcp`).
//
// Each test drives the real route handler end to end: an HTTP Request carrying
// a JSON-RPC 2.0 body goes in, the handler's JSON-RPC Response comes out. Only
// the external Supabase boundary is faked, so the auth checks, method routing,
// tool dispatch and error mapping under test are the production code paths.

type Row = { id: string; name: string; payload: unknown; updated_at: string };

const state = {
  validToken: "valid-token" as string | null,
  userId: "user-1",
  rows: [] as Row[],
  dbError: null as string | null,
  seenAuthHeader: null as string | null,
  clients: 0,
};

function fakeCreateClient(
  _url: string,
  _key: string,
  options?: { global?: { headers?: Record<string, string> } },
) {
  state.clients += 1;
  state.seenAuthHeader = options?.global?.headers?.Authorization ?? null;

  const makeQuery = () => {
    let filterId: string | null = null;
    let max = Number.POSITIVE_INFINITY;

    const settle = () => {
      if (state.dbError) return { data: null, error: { message: state.dbError } };
      const rows = [...state.rows].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
      if (filterId !== null) {
        return { data: rows.find((row) => row.id === filterId) ?? null, error: null };
      }
      return { data: rows.slice(0, max), error: null };
    };

    const query = {
      select: () => query,
      order: () => query,
      limit: (n: number) => {
        max = n;
        return query;
      },
      eq: (_column: string, value: string) => {
        filterId = value;
        return query;
      },
      in: () => query,
      maybeSingle: async () => settle(),
      then: (resolve: (value: unknown) => unknown) => resolve(settle()),
    };
    return query;
  };

  return {
    auth: {
      getUser: async (token?: string) =>
        state.validToken && token === state.validToken
          ? { data: { user: { id: state.userId } }, error: null }
          : { data: { user: null }, error: { message: "invalid JWT" } },
    },
    from: () => makeQuery(),
  };
}

mock.module("@supabase/supabase-js", () => ({ createClient: fakeCreateClient }));

const { handleMcp, handleMcpInfo } = await import("@/lib/ai/mcp.server");
const { MCP_TOOLS } = await import("@/lib/mcp-store");
const { builtInSkills } = await import("@/lib/studio-types");

const SUPABASE_URL = "https://example.supabase.co";
const SUPABASE_KEY = "publishable-test-key";

function rpc(method: string, params?: unknown, token?: string, id: number | string = 1) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  return new Request("http://localhost/api/mcp", {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
}

async function body(res: Response) {
  return (await res.json()) as {
    jsonrpc: string;
    id: unknown;
    result?: Record<string, unknown>;
    error?: { code: number; message: string };
  };
}

beforeEach(() => {
  process.env.SUPABASE_URL = SUPABASE_URL;
  process.env.SUPABASE_PUBLISHABLE_KEY = SUPABASE_KEY;
  state.validToken = "valid-token";
  state.rows = [
    {
      id: "doc-1",
      name: "Visa application",
      payload: {
        files: [{ name: "form.pdf", mime: "application/pdf", pages: 2, text: "Passport copy" }],
      },
      updated_at: "2026-01-02T00:00:00.000Z",
    },
    {
      id: "doc-2",
      name: "Invoice",
      payload: { files: [] },
      updated_at: "2026-01-01T00:00:00.000Z",
    },
  ];
  state.dbError = null;
  state.seenAuthHeader = null;
  state.clients = 0;
});

describe("GET /api/mcp — public server info", () => {
  test("reports the read-only tool list without authentication", async () => {
    const res = handleMcpInfo();
    expect(res.status).toBe(200);
    const info = (await res.json()) as {
      name: string;
      authRequired: boolean;
      tools: { name: string }[];
    };
    expect(info.name).toBe("studio-mcp");
    expect(info.authRequired).toBe(true);
    expect(info.tools.map((t) => t.name)).toEqual(MCP_TOOLS.map((t) => t.id));
  });
});

describe("unauthenticated requests", () => {
  test("initialize succeeds so a client can discover the server", async () => {
    const res = await handleMcp(rpc("initialize"));
    expect(res.status).toBe(200);
    const payload = await body(res);
    expect(payload.error).toBeUndefined();
    expect(payload.result?.serverInfo).toEqual({ name: "studio-mcp", version: "1.0.0" });
    expect(payload.result?.protocolVersion).toBe("2025-06-18");
  });

  test("ping succeeds without a token", async () => {
    const payload = await body(await handleMcp(rpc("ping")));
    expect(payload.error).toBeUndefined();
    expect(payload.result).toEqual({});
  });

  test("tools/list is rejected with -32001 when no bearer token is sent", async () => {
    const payload = await body(await handleMcp(rpc("tools/list")));
    expect(payload.error?.code).toBe(-32001);
    expect(state.clients).toBe(0);
  });

  test("tools/call is rejected with -32001 when no bearer token is sent", async () => {
    const payload = await body(await handleMcp(rpc("tools/call", { name: "list_documents" })));
    expect(payload.error?.code).toBe(-32001);
    expect(payload.result).toBeUndefined();
    expect(state.clients).toBe(0);
  });

  test("tools/list is rejected when the token is not a valid session", async () => {
    state.validToken = "other-token";
    const payload = await body(await handleMcp(rpc("tools/list", undefined, "expired-token")));
    expect(payload.error?.code).toBe(-32001);
    expect(payload.result).toBeUndefined();
  });

  test("tools/call is rejected when the token is not a valid session", async () => {
    state.validToken = "other-token";
    const payload = await body(
      await handleMcp(rpc("tools/call", { name: "check_database" }, "expired-token")),
    );
    expect(payload.error?.code).toBe(-32001);
  });

  test("malformed JSON returns a JSON-RPC parse error", async () => {
    const req = new Request("http://localhost/api/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not json",
    });
    const res = await handleMcp(req);
    expect(res.status).toBe(400);
    const payload = await body(res);
    expect(payload.error?.code).toBe(-32700);
  });

  test("reports -32000 when the database is not configured", async () => {
    delete process.env.SUPABASE_URL;
    const payload = await body(await handleMcp(rpc("tools/list", undefined, "valid-token")));
    expect(payload.error?.code).toBe(-32000);
  });
});

describe("authenticated requests", () => {
  test("tools/list returns every tool with an input schema", async () => {
    const payload = await body(await handleMcp(rpc("tools/list", undefined, "valid-token")));
    expect(payload.error).toBeUndefined();
    const tools = payload.result?.tools as {
      name: string;
      description: string;
      inputSchema: Record<string, unknown>;
    }[];
    expect(tools.map((t) => t.name)).toEqual(MCP_TOOLS.map((t) => t.id));
    for (const tool of tools) {
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.inputSchema).toMatchObject({ type: "object" });
    }
    const openDocument = tools.find((t) => t.name === "open_document");
    expect(openDocument?.inputSchema.required).toEqual(["id"]);
  });

  test("forwards the caller's bearer token to the database client", async () => {
    await handleMcp(rpc("tools/list", undefined, "valid-token"));
    expect(state.seenAuthHeader).toBe("Bearer valid-token");
  });

  test("echoes the JSON-RPC id", async () => {
    const payload = await body(await handleMcp(rpc("tools/list", undefined, "valid-token", "abc")));
    expect(payload.id).toBe("abc");
    expect(payload.jsonrpc).toBe("2.0");
  });

  test("tools/call list_documents returns the account's documents", async () => {
    const payload = await body(
      await handleMcp(rpc("tools/call", { name: "list_documents", arguments: {} }, "valid-token")),
    );
    expect(payload.error).toBeUndefined();
    const result = payload.result as {
      isError: boolean;
      content: { type: string; text: string }[];
    };
    expect(result.isError).toBe(false);
    const data = JSON.parse(result.content[0].text);
    expect(data.count).toBe(2);
    expect(data.documents[0]).toMatchObject({
      id: "doc-1",
      name: "Visa application",
      files: ["form.pdf"],
    });
  });

  test("tools/call list_documents honours the limit argument", async () => {
    const payload = await body(
      await handleMcp(
        rpc("tools/call", { name: "list_documents", arguments: { limit: 1 } }, "valid-token"),
      ),
    );
    const result = payload.result as { content: { text: string }[] };
    expect(JSON.parse(result.content[0].text).count).toBe(1);
  });

  test("tools/call open_document returns the document text", async () => {
    const payload = await body(
      await handleMcp(
        rpc("tools/call", { name: "open_document", arguments: { id: "doc-1" } }, "valid-token"),
      ),
    );
    const result = payload.result as { isError: boolean; content: { text: string }[] };
    expect(result.isError).toBe(false);
    const data = JSON.parse(result.content[0].text);
    expect(data.id).toBe("doc-1");
    expect(data.files[0]).toMatchObject({ name: "form.pdf", text: "Passport copy" });
  });

  test("tools/call open_document requires an id", async () => {
    const payload = await body(
      await handleMcp(rpc("tools/call", { name: "open_document", arguments: {} }, "valid-token")),
    );
    const result = payload.result as { isError: boolean; content: { text: string }[] };
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("document id");
  });

  test("tools/call open_document reports a missing document as a tool error", async () => {
    const payload = await body(
      await handleMcp(
        rpc("tools/call", { name: "open_document", arguments: { id: "nope" } }, "valid-token"),
      ),
    );
    const result = payload.result as { isError: boolean; content: { text: string }[] };
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("No document");
  });

  test("tools/call check_database reports a connected database", async () => {
    const payload = await body(
      await handleMcp(rpc("tools/call", { name: "check_database", arguments: {} }, "valid-token")),
    );
    const result = payload.result as { isError: boolean; content: { text: string }[] };
    expect(result.isError).toBe(false);
    const data = JSON.parse(result.content[0].text);
    expect(data.connected).toBe(true);
    expect(typeof data.latencyMs).toBe("number");
  });

  test("tools/call list_skills returns the built-in skills", async () => {
    const payload = await body(
      await handleMcp(rpc("tools/call", { name: "list_skills", arguments: {} }, "valid-token")),
    );
    const result = payload.result as { isError: boolean; content: { text: string }[] };
    expect(result.isError).toBe(false);
    const data = JSON.parse(result.content[0].text);
    expect(data.count).toBe(builtInSkills.length);
  });

  test("tools/call surfaces database failures as tool errors", async () => {
    state.dbError = "permission denied";
    const payload = await body(
      await handleMcp(rpc("tools/call", { name: "list_documents", arguments: {} }, "valid-token")),
    );
    const result = payload.result as { isError: boolean; content: { text: string }[] };
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("permission denied");
  });

  test("tools/call rejects an unknown tool name", async () => {
    const payload = await body(
      await handleMcp(
        rpc("tools/call", { name: "delete_everything", arguments: {} }, "valid-token"),
      ),
    );
    const result = payload.result as { isError: boolean; content: { text: string }[] };
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("Unknown tool");
  });

  test("an unknown JSON-RPC method returns -32601", async () => {
    const payload = await body(await handleMcp(rpc("resources/list", undefined, "valid-token")));
    expect(payload.error?.code).toBe(-32601);
  });
});
