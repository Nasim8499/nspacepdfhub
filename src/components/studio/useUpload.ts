import { useCallback, useState } from "react";
import { toast } from "sonner";
import { readStudioFile } from "@/lib/studio-files";
import { putLibraryItem, type LibraryItem } from "@/lib/studio-store";

export function useUpload(onAdded?: (items: LibraryItem[]) => void) {
  const [busy, setBusy] = useState(false);
  const upload = useCallback(async (files: FileList | File[]) => {
    setBusy(true);
    const added: LibraryItem[] = [];
    for (const f of Array.from(files)) {
      try {
        const item = { ...(await readStudioFile(f, crypto.randomUUID())), addedAt: new Date().toISOString() };
        await putLibraryItem(item);
        added.push(item);
      } catch (e) {
        toast.error(`Couldn't add ${f.name}`, { description: (e as Error).message });
      }
    }
    setBusy(false);
    if (added.length) { toast.success(`Added ${added.length} file${added.length > 1 ? "s" : ""} to your library`); onAdded?.(added); }
  }, [onAdded]);
  return { upload, busy };
}
