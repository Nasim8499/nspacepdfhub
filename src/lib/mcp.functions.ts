import { createServerFn } from "@tanstack/react-start";
import { MCP_TOOLS } from "@/lib/mcp-store";

// Reports whether the MCP endpoint and its dependencies are configured.
// Only booleans and public tool metadata are returned — never secrets.
export const getMcpStatus = createServerFn({ method: "GET" }).handler(async () => {
  const has = (k: string) => Boolean(process.env[k]?.trim());
  return {
    serverAvailable: true,
    authRequired: true,
    protocolVersion: "2025-06-18",
    aiGatewayConfigured: has("LOVABLE_API_KEY"),
    databaseConfigured: has("SUPABASE_URL") && has("SUPABASE_PUBLISHABLE_KEY"),
    tools: MCP_TOOLS.map(({ id, title, description, scope }) => ({ id, title, description, scope })),
  };
});
