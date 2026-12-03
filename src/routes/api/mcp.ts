import { createFileRoute } from "@tanstack/react-router";
import { handleMcp, handleMcpInfo } from "@/lib/ai/mcp.server";

// Read-only Model Context Protocol endpoint. GET returns public server info for
// the availability probe; POST speaks JSON-RPC 2.0 for connected assistants.
export const Route = createFileRoute("/api/mcp")({
  server: {
    handlers: {
      GET: () => handleMcpInfo(),
      POST: ({ request }) => handleMcp(request),
    },
  },
});
