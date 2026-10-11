import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/studio/AppShell";

export const Route = createFileRoute("/capabilities")({
  head: () => ({
    meta: [
      { title: "Capabilities & setup — Studio" },
      { name: "description", content: "What works out of the box, what needs API keys, and current file-type limits." },
      { property: "og:title", content: "Capabilities & setup — Studio" },
      { property: "og:description", content: "An honest overview of Studio features and limits." },
    ],
  }),
  component: Caps,
});

const groups = [
  { t: "Ready to use", items: ["Open and view PDFs with page thumbnails", "Click any text to replace it (covers the original and places editable text in the same spot)", "Add text, rectangles and whiteout; reorder, rotate and delete pages", "Download the edited PDF", "On-device library for PDFs, images and text files", "Built-in and custom Skills", "AI chat about your files with Lovable AI (requires sign-in)", "Install to home screen from the published site"] },
  { t: "Needs a key in Project Settings → Secrets", items: ["Google Gemini: GEMINI_API_KEY (optional GEMINI_MODEL)", "Custom OpenAI-compatible provider: CUSTOM_AI_BASE_URL, CUSTOM_AI_MODEL, CUSTOM_AI_API_KEY", "Browser Use: BROWSER_USE_API_KEY (saved for future features; not used yet)"] },
  { t: "Limits", items: ["Text replacement matches position and size, but fonts may differ from the original", "Scanned PDFs have no selectable text; AI can read them visually but may make mistakes", "Gemini and custom providers receive PDF text only, not the PDF pages as images", "Word (DOCX) files are not supported for preview or editing", "Up to 5 files and 20 MB per file per AI request", "Offline mode works only in the installed, published app"] },
];

function Caps() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <PageHeader title="Capabilities & setup" subtitle="What works now, what needs setup, and what's not supported." />
      <div className="space-y-4">
        {groups.map((g) => (
          <section key={g.t} className="glass rounded-2xl p-5">
            <h2 className="mb-2 font-semibold">{g.t}</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{g.items.map((i) => <li key={i}>{i}</li>)}</ul>
          </section>
        ))}
      </div>
    </div>
  );
}
