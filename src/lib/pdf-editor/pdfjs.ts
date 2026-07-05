// Lazy loader for pdfjs so SSR never touches window.
let cached: Promise<typeof import("pdfjs-dist")> | null = null;

export function loadPdfjs() {
  if (cached) return cached;
  cached = (async () => {
    const pdfjs = await import("pdfjs-dist");
    const workerUrl = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url"))
      .default;
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    return pdfjs;
  })();
  return cached;
}
