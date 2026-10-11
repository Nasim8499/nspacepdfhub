import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";
import { getLibraryItem, libraryItemToFile } from "@/lib/studio-store";

const PdfEditor = lazy(() => import("@/components/pdf-editor/PdfEditor").then((m) => ({ default: m.PdfEditor })));

export const Route = createFileRoute("/editor")({
  validateSearch: (s: Record<string, unknown>) => ({ id: typeof s.id === "string" ? s.id : undefined }),
  head: () => ({
    meta: [
      { title: "PDF Editor — Studio" },
      { name: "description", content: "Edit text in place, add text and shapes, whiteout, reorder, rotate and export PDFs locally." },
      { property: "og:title", content: "PDF Editor — Studio" },
      { property: "og:description", content: "A private in-browser PDF editor." },
    ],
  }),
  component: EditorPage,
});

function EditorPage() {
  const { id } = Route.useSearch();
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
    if (!id) return;
    getLibraryItem(id).then((it) => { if (it?.mime === "application/pdf") setFile(libraryItemToFile(it)); });
  }, [id]);
  return (
    <div className="h-full">
      <Suspense fallback={<div className="grid h-full place-items-center text-muted-foreground">Loading editor…</div>}>
        <PdfEditor initialFile={file} />
      </Suspense>
    </div>
  );
}
