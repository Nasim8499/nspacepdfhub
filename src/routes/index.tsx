import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";

const PdfEditor = lazy(() =>
  import("@/components/pdf-editor/PdfEditor").then((m) => ({ default: m.PdfEditor })),
);

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  return (
    <>
      <Suspense fallback={<div className="h-screen grid place-items-center bg-workspace text-white/70">Loading editor…</div>}>
        <PdfEditor />
      </Suspense>
      <Toaster richColors position="bottom-right" />
    </>
  );
}
