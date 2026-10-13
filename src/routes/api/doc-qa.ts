import { createFileRoute } from "@tanstack/react-router";
import { handleDocQa } from "@/lib/ai/doc-qa.server";
export const Route = createFileRoute("/api/doc-qa")({ server: { handlers: { POST: ({ request }) => handleDocQa(request) } } });
