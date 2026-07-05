import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import type { PageState, Annotation } from "./types";

function hexToRgb(hex: string) {
  const h = hex.replace("#", "");
  const n = parseInt(
    h.length === 3
      ? h.split("").map((c) => c + c).join("")
      : h,
    16,
  );
  return rgb(((n >> 16) & 0xff) / 255, ((n >> 8) & 0xff) / 255, (n & 0xff) / 255);
}

export async function exportEditedPdf(
  originalBytes: ArrayBuffer,
  pages: PageState[],
): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(originalBytes);
  const outDoc = await PDFDocument.create();
  const font = await outDoc.embedFont(StandardFonts.Helvetica);

  const copied = await outDoc.copyPages(
    srcDoc,
    pages.map((p) => p.originalIndex),
  );

  for (let i = 0; i < pages.length; i++) {
    const state = pages[i];
    const page = copied[i];
    // Apply rotation cumulatively on top of any existing rotation.
    const existing = page.getRotation().angle;
    page.setRotation(degrees((existing + state.rotation) % 360));
    outDoc.addPage(page);

    // Draw annotations in un-rotated page coordinate space.
    // Because pdf-lib coordinate system origin is bottom-left, convert from
    // our top-left normalized coords.
    const pw = state.width;
    const ph = state.height;

    for (const a of state.annotations) {
      drawAnnotation(page, a, pw, ph, font);
    }
  }

  return await outDoc.save();
}

function drawAnnotation(
  page: import("pdf-lib").PDFPage,
  a: Annotation,
  pw: number,
  ph: number,
  font: import("pdf-lib").PDFFont,
) {
  const x = a.x * pw;
  const w = a.w * pw;
  const h = a.h * ph;
  // top-left -> bottom-left y
  const y = ph - a.y * ph - h;

  if (a.type === "whiteout") {
    page.drawRectangle({
      x, y, width: w, height: h,
      color: hexToRgb(a.color || "#ffffff"),
    });
    return;
  }

  if (a.type === "rect") {
    const opts: Parameters<typeof page.drawRectangle>[0] = {
      x, y, width: w, height: h,
    };
    if (a.fill && a.fill !== "transparent") opts.color = hexToRgb(a.fill);
    if (a.stroke && a.stroke !== "transparent") {
      opts.borderColor = hexToRgb(a.stroke);
      opts.borderWidth = a.strokeWidth;
    }
    page.drawRectangle(opts);
    return;
  }

  if (a.type === "text") {
    if (a.bg && a.bg !== "transparent") {
      page.drawRectangle({
        x, y, width: w, height: h,
        color: hexToRgb(a.bg),
      });
    }
    const size = a.fontSize;
    // Draw text starting near top of box.
    const lines = a.text.split("\n");
    let cursorY = y + h - size;
    for (const line of lines) {
      page.drawText(line, {
        x: x + 2,
        y: cursorY,
        size,
        font,
        color: hexToRgb(a.color),
        maxWidth: w - 4,
      });
      cursorY -= size * 1.2;
    }
  }
}
