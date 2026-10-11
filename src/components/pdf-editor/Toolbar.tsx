import {
  MousePointer2, Type, Square, Highlighter, Eraser,
  Upload, Download, ZoomIn, ZoomOut, FileText,
} from "lucide-react";
import type { Tool } from "@/lib/pdf-editor/types";

type Props = {
  fileName: string | null;
  tool: Tool;
  onToolChange: (t: Tool) => void;
  zoom: number;
  onZoom: (z: number) => void;
  onUpload: () => void;
  onExport: () => void;
  canExport: boolean;
  exporting: boolean;
};

const tools: { id: Tool; icon: React.ComponentType<{ size?: number }>; label: string }[] = [
  { id: "select", icon: MousePointer2, label: "Select" },
  { id: "edit-text", icon: Highlighter, label: "Edit text" },
  { id: "text", icon: Type, label: "Add text" },
  { id: "rect", icon: Square, label: "Rectangle" },
  { id: "whiteout", icon: Eraser, label: "Whiteout" },
];

export function Toolbar(p: Props) {
  return (
    <header className="h-14 bg-toolbar text-toolbar-foreground border-b border-border flex items-center px-3 gap-1 shrink-0">
      <div className="flex items-center gap-2 pr-3 mr-2 border-r border-border">
        <div className="w-8 h-8 rounded-md bg-primary text-primary-foreground grid place-items-center font-bold text-sm">
          R
        </div>
        <div className="leading-tight">
          <div className="text-sm font-semibold">RedPDF</div>
          <div className="text-[10px] text-muted-foreground -mt-0.5">Edit locally</div>
        </div>
      </div>

      <button className="tool-btn hover:tool-btn-hover" onClick={p.onUpload} title="Open PDF">
        <Upload size={16} /> Open
      </button>

      <div className="w-px h-6 bg-foreground/10 mx-1" />

      <div className="flex items-center gap-0.5">
        {tools.map((t) => {
          const Icon = t.icon;
          const active = p.tool === t.id;
          return (
            <button
              key={t.id}
              className={`tool-btn ${active ? "tool-btn-active" : "hover:tool-btn-hover"}`}
              onClick={() => p.onToolChange(t.id)}
              title={t.label}
              disabled={!p.canExport}
            >
              <Icon size={16} />
              <span className="hidden md:inline">{t.label}</span>
            </button>
          );
        })}
      </div>

      <div className="w-px h-6 bg-foreground/10 mx-1" />

      <div className="flex items-center gap-1">
        <button
          className="tool-btn hover:tool-btn-hover"
          onClick={() => p.onZoom(Math.max(0.4, p.zoom - 0.2))}
          disabled={!p.canExport}
          title="Zoom out"
        >
          <ZoomOut size={16} />
        </button>
        <span className="text-xs w-12 text-center tabular-nums">
          {Math.round(p.zoom * 100)}%
        </span>
        <button
          className="tool-btn hover:tool-btn-hover"
          onClick={() => p.onZoom(Math.min(3, p.zoom + 0.2))}
          disabled={!p.canExport}
          title="Zoom in"
        >
          <ZoomIn size={16} />
        </button>
      </div>

      <div className="ml-auto flex items-center gap-2">
        {p.fileName && (
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground">
            <FileText size={14} />
            <span className="max-w-[220px] truncate">{p.fileName}</span>
          </div>
        )}
        <button
          className="tool-btn bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
          onClick={p.onExport}
          disabled={!p.canExport || p.exporting}
        >
          <Download size={16} />
          {p.exporting ? "Exporting…" : "Download"}
        </button>
      </div>
    </header>
  );
}
