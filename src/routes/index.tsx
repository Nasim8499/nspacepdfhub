import { createFileRoute } from "@tanstack/react-router";
import { DocumentWorkspace } from "@/components/studio/DocumentWorkspace";
import { pageHead } from "@/lib/metadata";
export const Route = createFileRoute("/")({head: () => pageHead("Studio AI Workspace", "Your private workspace for PDFs, images, grounded AI analysis and document recreation."), component: Home});
function Home() { return <DocumentWorkspace minimal />; }
