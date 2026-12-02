import { useEffect, useRef, useState, useCallback } from "react";
import { loadPdfjs } from "@/lib/pdf-editor/pdfjs";
import type { Annotation, PageState, Tool } from "@/lib/pdf-editor/types";

type Props = {
  pdf: any;
  pageState: PageState;
  pageIndex: number;
  zoom: number;
  tool: Tool;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onAddAnnotation: (a: Annotation) => void;
  onUpdateAnnotation: (id: string, patch: Partial<Annotation>) => void;
  onDeleteAnnotation: (id: string) => void;
};

type DragState =
  | { kind: "draw"; startX: number; startY: number; curX: number; curY: number }
  | { kind: "move"; id: string; startMouseX: number; startMouseY: number; startX: number; startY: number }
  | { kind: "resize"; id: string; startMouseX: number; startMouseY: number; startW: number; startH: number }
  | null;

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export function PageView({
  pdf,
  pageState,
  pageIndex,
  zoom,
  tool,
  selectedId,
  onSelect,
  onAddAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [renderedSize, setRenderedSize] = useState({ w: 0, h: 0 });
  const [drag, setDrag] = useState<DragState>(null);
  const [pill, setPill] = useState<{
    text: string;
    x: number; y: number;          // pill anchor in page pixels
    norm: { x: number; y: number; w: number; h: number };
    fontSizePt: number;
  } | null>(null);

  // Render page + text layer whenever page/zoom/rotation changes.
  useEffect(() => {
    let cancelled = false;
    let renderTask: any = null;
    (async () => {
      const pdfjs = await loadPdfjs();
      const page = await pdf.getPage(pageState.originalIndex + 1);
      if (cancelled) return;
      const viewport = page.getViewport({ scale: zoom, rotation: pageState.rotation });
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d")!;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      setRenderedSize({ w: viewport.width, h: viewport.height });

      renderTask = page.render({ canvasContext: ctx, viewport, canvas });
      try { await renderTask.promise; } catch (_) { /* cancelled */ }
      if (cancelled) return;

      // Render text layer for "edit-text" tool interactivity.
      const textLayer = textLayerRef.current;
      if (textLayer) {
        textLayer.innerHTML = "";
        textLayer.style.width = `${viewport.width}px`;
        textLayer.style.height = `${viewport.height}px`;
        const textContent = await page.getTextContent();
        // Manual placement, since pdfjs.renderTextLayer API varies across versions.
        for (const item of textContent.items as any[]) {
          if (!item.str) continue;
          const tx = pdfjs.Util.transform(viewport.transform, item.transform);
          const fontHeight = Math.hypot(tx[2], tx[3]);
          const angle = Math.atan2(tx[1], tx[0]);
          const el = document.createElement("span");
          el.textContent = item.str;
          el.style.position = "absolute";
          el.style.left = `${tx[4]}px`;
          el.style.top = `${tx[5] - fontHeight}px`;
          el.style.fontSize = `${fontHeight}px`;
          el.style.fontFamily = item.fontName || "sans-serif";
          el.style.transformOrigin = "0 100%";
          el.style.whiteSpace = "pre";
          el.style.color = "transparent";
          el.style.cursor = "text";
          if (angle !== 0) el.style.transform = `rotate(${angle}rad)`;
          el.dataset.pdfText = item.str;
          // Store the original unrotated bbox in normalized coords for edit-text tool.
          // Compute width in device px from item.width scaled by viewport scale.
          const width = (item.width || 0) * (viewport.scale || 1);
          el.style.width = `${width}px`;
          el.style.height = `${fontHeight}px`;
          textLayer.appendChild(el);
        }
      }
    })();
    return () => {
      cancelled = true;
      if (renderTask) try { renderTask.cancel(); } catch (_) {}
    };
  }, [pdf, pageState.originalIndex, pageState.rotation, zoom]);

  useEffect(() => { setPill(null); }, [tool, pageState.originalIndex, zoom]);

  // Convert screen coords (relative to overlay) → normalized un-rotated page coords.
  const screenToNorm = useCallback(
    (sx: number, sy: number) => {
      const { w, h } = renderedSize;
      if (!w || !h) return { x: 0, y: 0 };
      // Un-rotate: overlay is in rotated space. Map back to un-rotated.
      // Rotated width/height:
      const rot = pageState.rotation;
      let ux = sx / w;
      let uy = sy / h;
      if (rot === 90) {
        // rotated: rW = pH*scale, rH = pW*scale; screen(x,y) -> unrot(x=uy_rot, y=1-ux_rot)
        const nx = uy;
        const ny = 1 - ux;
        return { x: nx, y: ny };
      } else if (rot === 180) {
        return { x: 1 - ux, y: 1 - uy };
      } else if (rot === 270) {
        return { x: 1 - uy, y: ux };
      }
      return { x: ux, y: uy };
    },
    [renderedSize, pageState.rotation],
  );

  // Given normalized rect in un-rotated space, get screen rect in rotated overlay.
  const normRectToScreen = useCallback(
    (a: { x: number; y: number; w: number; h: number }) => {
      const { w, h } = renderedSize;
      const rot = pageState.rotation;
      // Corners in unrot normalized
      const x1 = a.x, y1 = a.y, x2 = a.x + a.w, y2 = a.y + a.h;
      let sx1: number, sy1: number, sx2: number, sy2: number;
      if (rot === 0) {
        sx1 = x1; sy1 = y1; sx2 = x2; sy2 = y2;
      } else if (rot === 90) {
        // unrot(x,y) -> rotated(x_r = 1-y, y_r = x)
        sx1 = 1 - y2; sy1 = x1; sx2 = 1 - y1; sy2 = x2;
      } else if (rot === 180) {
        sx1 = 1 - x2; sy1 = 1 - y2; sx2 = 1 - x1; sy2 = 1 - y1;
      } else {
        sx1 = y1; sy1 = 1 - x2; sx2 = y2; sy2 = 1 - x1;
      }
      return { x: sx1 * w, y: sy1 * h, w: (sx2 - sx1) * w, h: (sy2 - sy1) * h };
    },
    [renderedSize, pageState.rotation],
  );

  function onMouseDown(e: React.MouseEvent) {
    if (tool === "select") return;
    const rect = overlayRef.current!.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    if (tool === "text") {
      const n = screenToNorm(sx, sy);
      const fontSizePt = 14;
      const wNorm = 200 / pageState.width;
      const hNorm = (fontSizePt * 1.4) / pageState.height;
      const id = uid();
      onAddAnnotation({
        id, type: "text",
        x: n.x, y: n.y, w: wNorm, h: hNorm,
        text: "Text", fontSize: fontSizePt,
        color: "#111111", bg: null,
      });
      onSelect(id);
      return;
    }
    if (tool === "rect" || tool === "whiteout") {
      setDrag({ kind: "draw", startX: sx, startY: sy, curX: sx, curY: sy });
    }
  }

  function onMouseMove(e: React.MouseEvent) {
    if (!drag) return;
    const rect = overlayRef.current!.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    if (drag.kind === "draw") setDrag({ ...drag, curX: sx, curY: sy });
    else if (drag.kind === "move") {
      const dx = sx - drag.startMouseX;
      const dy = sy - drag.startMouseY;
      const { w, h } = renderedSize;
      const rot = pageState.rotation;
      // Convert dx,dy from rotated screen to un-rotated normalized delta
      let ndx: number, ndy: number;
      if (rot === 0) { ndx = dx / w; ndy = dy / h; }
      else if (rot === 90) { ndx = dy / h; ndy = -dx / w; }
      else if (rot === 180) { ndx = -dx / w; ndy = -dy / h; }
      else { ndx = -dy / h; ndy = dx / w; }
      onUpdateAnnotation(drag.id, { x: drag.startX + ndx, y: drag.startY + ndy } as Partial<Annotation>);
    } else if (drag.kind === "resize") {
      const dx = sx - drag.startMouseX;
      const dy = sy - drag.startMouseY;
      const { w, h } = renderedSize;
      const rot = pageState.rotation;
      let ndw: number, ndh: number;
      if (rot === 0) { ndw = dx / w; ndh = dy / h; }
      else if (rot === 90) { ndw = dy / h; ndh = -dx / w; }
      else if (rot === 180) { ndw = -dx / w; ndh = -dy / h; }
      else { ndw = -dy / h; ndh = dx / w; }
      onUpdateAnnotation(drag.id, {
        w: Math.max(0.01, drag.startW + ndw),
        h: Math.max(0.01, drag.startH + ndh),
      } as Partial<Annotation>);
    }
  }

  function onMouseUp() {
    if (!drag) return;
    if (drag.kind === "draw") {
      const x1 = Math.min(drag.startX, drag.curX);
      const y1 = Math.min(drag.startY, drag.curY);
      const x2 = Math.max(drag.startX, drag.curX);
      const y2 = Math.max(drag.startY, drag.curY);
      if (x2 - x1 > 4 && y2 - y1 > 4) {
        const n1 = screenToNorm(x1, y1);
        const n2 = screenToNorm(x2, y2);
        const nx = Math.min(n1.x, n2.x);
        const ny = Math.min(n1.y, n2.y);
        const nw = Math.abs(n2.x - n1.x);
        const nh = Math.abs(n2.y - n1.y);
        const id = uid();
        if (tool === "rect") {
          onAddAnnotation({
            id, type: "rect", x: nx, y: ny, w: nw, h: nh,
            fill: "transparent", stroke: "#dc2626", strokeWidth: 2,
          });
        } else if (tool === "whiteout") {
          onAddAnnotation({
            id, type: "whiteout", x: nx, y: ny, w: nw, h: nh,
            color: "#ffffff",
          });
        }
        onSelect(id);
      }
    }
    
    setDrag(null);
  }

  // Click a word → floating pill with Edit / Remove / Copy (Acrobat-style).
  function onTextClick(e: React.MouseEvent) {
    if (tool !== "edit-text" && tool !== "select") return;
    const target = (e.target as HTMLElement).closest("[data-pdf-text]") as HTMLElement | null;
    if (!target?.dataset.pdfText) return;
    e.stopPropagation();
    const overlayRect = overlayRef.current!.getBoundingClientRect();
    const bb = target.getBoundingClientRect();
    const sx = bb.left - overlayRect.left;
    const sy = bb.top - overlayRect.top;
    const n1 = screenToNorm(sx, sy);
    const n2 = screenToNorm(sx + bb.width, sy + bb.height);
    const norm = {
      x: Math.min(n1.x, n2.x),
      y: Math.min(n1.y, n2.y),
      w: Math.abs(n2.x - n1.x),
      h: Math.abs(n2.y - n1.y),
    };
    const fontSizePt = ((bb.height / (renderedSize.h || 1)) * pageState.height) || 12;
    setPill({ text: target.dataset.pdfText, x: sx, y: sy, norm, fontSizePt });
  }

  function pillEdit() {
    if (!pill) return;
    const { norm, text, fontSizePt } = pill;
    onAddAnnotation({
      id: uid(), type: "whiteout",
      x: norm.x - 0.002, y: norm.y - 0.002, w: norm.w + 0.004, h: norm.h + 0.004,
      color: "#ffffff",
    });
    const textId = uid();
    onAddAnnotation({
      id: textId, type: "text",
      x: norm.x, y: norm.y, w: norm.w + 0.02, h: norm.h + 0.005,
      text, fontSize: fontSizePt, color: "#111111", bg: null,
    });
    onSelect(textId);
    setPill(null);
  }

  function pillRemove() {
    if (!pill) return;
    const { norm } = pill;
    const id = uid();
    onAddAnnotation({
      id, type: "whiteout",
      x: norm.x - 0.002, y: norm.y - 0.002, w: norm.w + 0.004, h: norm.h + 0.004,
      color: "#ffffff",
    });
    onSelect(id);
    setPill(null);
  }

  async function pillCopy() {
    if (!pill) return;
    try { await navigator.clipboard.writeText(pill.text); } catch { /* clipboard blocked */ }
    setPill(null);
  }

  // Cursor
  const cursor =
    tool === "text" ? "text" :
    tool === "rect" || tool === "whiteout" ? "crosshair" :
    tool === "edit-text" ? "text" : "default";

  return (
    <div
      className="relative shadow-xl bg-white"
      style={{ width: renderedSize.w, height: renderedSize.h }}
    >
      <canvas ref={canvasRef} className="block" />
      <div
        ref={textLayerRef}
        onClick={onTextClick}
        className="absolute inset-0 overflow-hidden select-none"
        style={{ pointerEvents: tool === "edit-text" || tool === "select" ? "auto" : "none" }}
      />
      <div
        ref={overlayRef}
        className="absolute inset-0"
        style={{ cursor }}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
        onClick={(e) => {
          if (e.target === overlayRef.current && tool === "select") onSelect(null);
        }}
      >
        {pageState.annotations.map((a) => {
          const r = normRectToScreen(a);
          const isSelected = selectedId === a.id;
          return (
            <AnnotationView
              key={a.id}
              a={a}
              rect={r}
              scale={zoom}
              pageWidth={pageState.width}
              rotation={pageState.rotation}
              selected={isSelected}
              tool={tool}
              onSelect={() => onSelect(a.id)}
              onStartMove={(e) => {
                if (tool !== "select") return;
                e.stopPropagation();
                const orect = overlayRef.current!.getBoundingClientRect();
                setDrag({
                  kind: "move", id: a.id,
                  startMouseX: e.clientX - orect.left,
                  startMouseY: e.clientY - orect.top,
                  startX: a.x, startY: a.y,
                });
              }}
              onStartResize={(e) => {
                e.stopPropagation();
                const orect = overlayRef.current!.getBoundingClientRect();
                setDrag({
                  kind: "resize", id: a.id,
                  startMouseX: e.clientX - orect.left,
                  startMouseY: e.clientY - orect.top,
                  startW: a.w, startH: a.h,
                });
              }}
              onChange={(patch) => onUpdateAnnotation(a.id, patch)}
              onDelete={() => onDeleteAnnotation(a.id)}
            />
          );
        })}
        {drag?.kind === "draw" && (
          <div
            className="absolute border-2 border-primary bg-primary/10 pointer-events-none"
            style={{
              left: Math.min(drag.startX, drag.curX),
              top: Math.min(drag.startY, drag.curY),
              width: Math.abs(drag.curX - drag.startX),
              height: Math.abs(drag.curY - drag.startY),
            }}
          />
        )}
      </div>
      {pill && (
        <div
          className="glass absolute z-30 flex items-center gap-1 rounded-full p-1 text-xs shadow-lg animate-in fade-in zoom-in-95 duration-150"
          style={{ left: Math.max(4, Math.min(pill.x, (renderedSize.w || 0) - 190)), top: Math.max(4, pill.y - 46) }}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <button onClick={pillEdit} className="rounded-full bg-primary px-3 py-1.5 font-medium text-primary-foreground transition active:scale-95">Edit text</button>
          <button onClick={pillRemove} className="rounded-full px-3 py-1.5 font-medium text-foreground/80 transition hover:bg-foreground/10 active:scale-95">Remove</button>
          <button onClick={() => void pillCopy()} className="rounded-full px-3 py-1.5 font-medium text-foreground/80 transition hover:bg-foreground/10 active:scale-95">Copy</button>
          <button onClick={() => setPill(null)} aria-label="Close" className="grid h-7 w-7 place-items-center rounded-full text-muted-foreground hover:bg-foreground/10">×</button>
        </div>
      )}
      <div className="absolute -top-6 left-0 text-xs text-muted-foreground">
        Page {pageIndex + 1}
      </div>
    </div>
  );
}

function AnnotationView({
  a, rect, scale, pageWidth, rotation, selected, tool,
  onSelect, onStartMove, onStartResize, onChange, onDelete,
}: {
  a: Annotation;
  rect: { x: number; y: number; w: number; h: number };
  scale: number;
  pageWidth: number;
  rotation: number;
  selected: boolean;
  tool: Tool;
  onSelect: () => void;
  onStartMove: (e: React.MouseEvent) => void;
  onStartResize: (e: React.MouseEvent) => void;
  onChange: (patch: Partial<Annotation>) => void;
  onDelete: () => void;
}) {
  const common: React.CSSProperties = {
    position: "absolute",
    left: rect.x,
    top: rect.y,
    width: rect.w,
    height: rect.h,
    transform: rotation ? `rotate(${rotation}deg)` : undefined,
    transformOrigin: "top left",
  };
  // With rotation, we need to position after rotation origin — simplify: rotate then translate.
  if (rotation) {
    // Adjust so rotated box occupies same visible area. Easier approach: don't rotate content,
    // display bbox as-is (which is correct because we already converted to rotated screen coords),
    // but rotate inner text by -rotation? For MVP: ignore inner rotation; content is drawn in screen space.
    common.transform = undefined;
  }

  const border = selected ? "2px solid var(--color-primary)" : "1px dashed rgba(0,0,0,0.15)";

  if (a.type === "whiteout") {
    return (
      <div
        style={{ ...common, background: a.color, border, cursor: tool === "select" ? "move" : "default" }}
        onMouseDown={(e) => { onSelect(); onStartMove(e); }}
      >
        {selected && <Handles onResize={onStartResize} onDelete={onDelete} />}
      </div>
    );
  }

  if (a.type === "rect") {
    return (
      <div
        style={{
          ...common,
          background: a.fill === "transparent" ? "transparent" : a.fill,
          border: a.stroke === "transparent"
            ? border
            : `${Math.max(1, a.strokeWidth * scale)}px solid ${a.stroke}`,
          cursor: tool === "select" ? "move" : "default",
        }}
        onMouseDown={(e) => { onSelect(); onStartMove(e); }}
      >
        {selected && <Handles onResize={onStartResize} onDelete={onDelete} />}
      </div>
    );
  }

  // text
  const fontPx = a.fontSize * scale;
  return (
    <div
      style={{
        ...common,
        border,
        background: a.bg && a.bg !== "transparent" ? a.bg : "transparent",
        cursor: tool === "select" ? "move" : "text",
      }}
      onMouseDown={(e) => {
        onSelect();
        if (tool === "select") onStartMove(e);
      }}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <textarea
        value={a.text}
        onChange={(e) => onChange({ text: e.target.value } as Partial<Annotation>)}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          height: "100%",
          background: "transparent",
          color: a.color,
          fontSize: `${fontPx}px`,
          lineHeight: 1.2,
          border: "none",
          outline: "none",
          resize: "none",
          padding: "1px 2px",
          fontFamily: "Helvetica, Arial, sans-serif",
        }}
      />
      {selected && <Handles onResize={onStartResize} onDelete={onDelete} />}
    </div>
  );
}

function Handles({
  onResize, onDelete,
}: { onResize: (e: React.MouseEvent) => void; onDelete: () => void }) {
  return (
    <>
      <div
        onMouseDown={onResize}
        className="absolute -right-1.5 -bottom-1.5 w-3 h-3 bg-primary border border-white rounded-sm cursor-nwse-resize"
      />
      <button
        onClick={(e) => { e.stopPropagation(); onDelete(); }}
        className="absolute -top-3 -right-3 w-6 h-6 rounded-full bg-primary text-foreground text-xs shadow flex items-center justify-center hover:bg-primary/90"
        title="Delete"
      >
        ×
      </button>
    </>
  );
}

