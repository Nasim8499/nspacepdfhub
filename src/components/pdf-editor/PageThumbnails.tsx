import { useEffect, useRef, useState } from "react";
import {
  DndContext, PointerSensor, useSensor, useSensors, closestCenter, type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext, useSortable, verticalListSortingStrategy, arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { RotateCw, Trash2 } from "lucide-react";
import type { PageState } from "@/lib/pdf-editor/types";
import { loadPdfjs } from "@/lib/pdf-editor/pdfjs";

type Props = {
  pdf: any;
  pages: PageState[];
  currentIndex: number;
  onReorder: (next: PageState[]) => void;
  onSelectPage: (i: number) => void;
  onRotatePage: (i: number) => void;
  onDeletePage: (i: number) => void;
};

export function PageThumbnails(props: Props) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = props.pages.findIndex((p) => id(p) === active.id);
    const to = props.pages.findIndex((p) => id(p) === over.id);
    if (from < 0 || to < 0) return;
    props.onReorder(arrayMove(props.pages, from, to));
  }

  return (
    <aside className="w-52 shrink-0 bg-panel border-r border-border overflow-y-auto">
      <div className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide sticky top-0 bg-panel z-10 border-b border-border">
        Pages
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={props.pages.map(id)} strategy={verticalListSortingStrategy}>
          <ul className="py-2 space-y-2 px-3">
            {props.pages.map((p, i) => (
              <Thumb
                key={id(p)}
                id={id(p)}
                pdf={props.pdf}
                page={p}
                index={i}
                active={i === props.currentIndex}
                onClick={() => props.onSelectPage(i)}
                onRotate={() => props.onRotatePage(i)}
                onDelete={() => props.onDeletePage(i)}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
    </aside>
  );
}

function id(p: PageState) { return `p-${p.originalIndex}-${p.rotation}-${p.annotations.length}-${Math.random().toString(36).slice(2, 6)}`; }
// stable id: use only originalIndex plus incremental position — but arrayMove needs stable id.
// Simpler: id based on originalIndex + inserted count would collide if page duplicated. We don't duplicate.
// Provide truly stable id by referencing object identity through a WeakMap.
const idMap = new WeakMap<PageState, string>();
function stableId(p: PageState) {
  let v = idMap.get(p);
  if (!v) { v = `pg-${Math.random().toString(36).slice(2, 10)}`; idMap.set(p, v); }
  return v;
}
// override
(id as any) = stableId;

function Thumb({
  id, pdf, page, index, active, onClick, onRotate, onDelete,
}: {
  id: string; pdf: any; page: PageState; index: number; active: boolean;
  onClick: () => void; onRotate: () => void; onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await loadPdfjs();
      const p = await pdf.getPage(page.originalIndex + 1);
      if (cancelled) return;
      const viewport = p.getViewport({ scale: 0.25, rotation: page.rotation });
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext("2d")!;
      try {
        await p.render({ canvasContext: ctx, viewport, canvas }).promise;
        if (!cancelled) setReady(true);
      } catch (_) {}
    })();
    return () => { cancelled = true; };
  }, [pdf, page.originalIndex, page.rotation]);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }}
      {...attributes} {...listeners}
      className="group"
    >
      <button
        onClick={onClick}
        className={`w-full block rounded-md overflow-hidden border-2 bg-white shadow-sm transition ${
          active ? "border-primary ring-2 ring-primary/30" : "border-transparent hover:border-primary/40"
        }`}
      >
        <div className="relative aspect-[3/4] flex items-center justify-center bg-white">
          <canvas ref={canvasRef} className="max-w-full max-h-full" style={{ opacity: ready ? 1 : 0 }} />
          {!ready && <div className="absolute inset-0 animate-pulse bg-muted" />}
        </div>
      </button>
      <div className="flex items-center justify-between mt-1 px-1">
        <span className="text-xs text-muted-foreground">{index + 1}</span>
        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition">
          <IconBtn onClick={(e) => { e.stopPropagation(); onRotate(); }} title="Rotate 90°">
            <RotateCw size={13} />
          </IconBtn>
          <IconBtn onClick={(e) => { e.stopPropagation(); onDelete(); }} title="Delete page">
            <Trash2 size={13} />
          </IconBtn>
        </div>
      </div>
    </li>
  );
}

function IconBtn({ children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      className="w-6 h-6 rounded flex items-center justify-center text-muted-foreground hover:bg-primary/10 hover:text-primary"
    >
      {children}
    </button>
  );
}
