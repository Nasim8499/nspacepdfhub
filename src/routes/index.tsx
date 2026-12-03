import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { DocumentWorkspace } from "@/components/studio/DocumentWorkspace";
import { pageHead } from "@/lib/metadata";
export const Route = createFileRoute("/")({head: () => pageHead("Studio AI Workspace", "Your private workspace for PDFs, images, grounded AI analysis and document recreation."), component: Home});

// The studio reads local storage, IndexedDB and the auth session, so it renders on the
// client only. Server rendering it produced a Suspense failure (React #419) on every load.
function Home() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) {
    return (
      <div className="mx-auto flex h-full w-full max-w-3xl flex-col gap-4 px-4 pt-16">
        <div className="h-8 w-40 animate-pulse rounded-lg bg-foreground/5" />
        <div className="grid grid-cols-2 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-foreground/5" />
          ))}
        </div>
        <div className="mt-auto h-24 animate-pulse rounded-3xl bg-foreground/5" />
      </div>
    );
  }
  return <DocumentWorkspace minimal />;
}
