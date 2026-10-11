import { createFileRoute } from "@tanstack/react-router";
import { handleStudioAi } from "@/lib/ai/studio.server";
export const Route = createFileRoute("/api/studio")({ server: { handlers: { POST: ({ request }) => handleStudioAi(request) } } });