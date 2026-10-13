import { createFileRoute } from "@tanstack/react-router";
import { DocumentWorkspace } from "@/components/studio/DocumentWorkspace";
import { pageHead } from "@/lib/metadata";
export const Route = createFileRoute("/chat")({validateSearch: (s: Record<string,unknown>) => ({id: typeof s.id === "string" ? s.id : undefined}), head: () => pageHead("Document Analysis", "Grounded document conversations, extraction and reviewable reconstruction briefs."), component: Chat});
function Chat() { const {id} = Route.useSearch(); return <DocumentWorkspace initialId={id}/>; }
