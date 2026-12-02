import { useEffect, useState } from "react";
import { History, RotateCcw, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { clearVersions, deleteVersion, listVersions, type PdfVersion } from "@/lib/pdf-editor/versions";

type Props = {
  open: boolean;
  onClose: () => void;
  /** bump this number to refresh after a new snapshot is stored */
  refreshKey?: number;
  onRestore: (version: PdfVersion) => void;
};

const ago = (iso: string) => {
  const seconds = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });
};

export function HistoryDrawer({ open, onClose, refreshKey = 0, onRestore }: Props) {
  const [versions, setVersions] = useState<PdfVersion[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    listVersions().then((v) => { if (alive) setVersions(v); }).catch(() => {});
    return () => { alive = false; };
  }, [open, refreshKey]);

  if (!open) return null;

  return (
    <>
      <div onClick={onClose} className="fixed inset-0 z-40 bg-foreground/20 backdrop-blur-sm" />
      <aside
        aria-label="Version history"
        className="glass pt-safe fixed inset-y-0 right-0 z-50 flex w-[min(22rem,88vw)] flex-col rounded-l-3xl border-r-0"
      >
        <div className="flex items-center justify-between px-5 py-4">
          <span className="flex items-center gap-2 font-semibold"><History size={17} /> Version history</span>
          <button aria-label="Close history" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full hover:bg-foreground/5"><X size={18} /></button>
        </div>

        <div className="min-h-0 flex-1 space-y-2 overflow-auto px-3 pb-4">
          {versions.length === 0 && (
            <p className="px-3 py-6 text-sm text-muted-foreground">
              No versions yet. Every edit is snapshotted automatically on this device — keep editing and they will appear here.
            </p>
          )}
          {versions.map((v, index) => (
            <div key={v.id} className="rounded-2xl border border-foreground/10 bg-background/70 p-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium">Version {versions.length - index}</span>
                <span className="text-[11px] text-muted-foreground">{ago(v.createdAt)}</span>
              </div>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{v.label} · page {v.current + 1} of {v.pages.length}</p>
              <div className="mt-2 flex items-center gap-2">
                <Button
                  size="sm"
                  className="rounded-full"
                  disabled={busy === v.id}
                  onClick={() => { setBusy(v.id); onRestore(v); setBusy(null); }}
                >
                  <RotateCcw size={13} /> Restore this version
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Delete version"
                  onClick={() => { void deleteVersion(v.id); setVersions((prev) => prev.filter((x) => x.id !== v.id)); }}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            </div>
          ))}
        </div>

        {versions.length > 0 && (
          <div className="border-t p-3 pb-safe">
            <Button
              variant="ghost"
              className="w-full rounded-full text-muted-foreground"
              onClick={() => { void clearVersions(); setVersions([]); }}
            >
              Clear all versions
            </Button>
          </div>
        )}
      </aside>
    </>
  );
}
