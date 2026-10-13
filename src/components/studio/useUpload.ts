import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { readStudioFile } from "@/lib/studio-files";
import { putLibraryItem, type LibraryItem } from "@/lib/studio-store";

export function useUpload(onAdded?: (items: LibraryItem[]) => void) {
  const [busy, setBusy] = useState(false);
  const [queue, setQueue] = useState<{ id: string; name: string; size: number; status: "waiting" | "reading" | "ready" | "error" | "cancelled"; error?: string }[]>([]);
  const cancelled = useRef(new Set<string>());
  const active = useRef(false);
  const cancel = (id: string) => { cancelled.current.add(id); setQueue(q => q.map(x => x.id === id ? { ...x, status: "cancelled" } : x)); };
  const upload = useCallback(async (files: FileList | File[]) => {
    if (active.current) return toast.info("Please wait for the current files to finish");
    active.current = true;
    setBusy(true);
    const entries = Array.from(files).map(file => ({ file, id: crypto.randomUUID() }));
    setQueue(entries.map(({file, id}) => ({id, name: file.name, size: file.size, status: "waiting"})));
    const added: LibraryItem[] = [];
    for (const { file: f, id } of entries) {
      if (cancelled.current.has(id)) continue;
      setQueue(q => q.map(x => x.id === id ? { ...x, status: "reading" } : x));
      try {
        const item = { ...(await readStudioFile(f, id)), addedAt: new Date().toISOString() };
        if (cancelled.current.has(id)) continue;
        await putLibraryItem(item);
        added.push(item);
        setQueue(q => q.map(x => x.id === id ? { ...x, status: "ready" } : x));
      } catch (e) {
        setQueue(q => q.map(x => x.id === id ? { ...x, status: "error", error: (e as Error).message } : x));
        toast.error(`Couldn't add ${f.name}`, { description: (e as Error).message });
      }
    }
    setBusy(false);
    active.current = false;
    if (added.length) { toast.success(`Added ${added.length} file${added.length > 1 ? "s" : ""} to your library`); onAdded?.(added); }
  }, [onAdded]);
  return { upload, busy, queue, cancel };
}
