import { CheckCircle2, Loader2, X, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUpload } from "./useUpload";

export function UploadQueue({ queue, cancel }: Pick<ReturnType<typeof useUpload>, "queue" | "cancel">) {
  if (!queue.length) return null;
  return <div className="my-4 divide-y rounded-lg border bg-card" aria-live="polite">{queue.map(q => <div key={q.id} className="flex items-center gap-3 p-3 text-sm">
    {q.status === "reading" ? <Loader2 size={18} className="animate-spin text-primary" /> : q.status === "ready" ? <CheckCircle2 size={18} className="text-success" /> : <FileText size={18} className="text-muted-foreground" />}
    <div className="min-w-0 flex-1"><p className="truncate font-medium">{q.name}</p><p className="text-xs text-muted-foreground">{(q.size / 1024).toFixed(0)} KB · {q.error || ({reading: "Reading and building preview…", waiting: "Waiting", ready: "Saved on this device", cancelled: "Cancelled", error: "Failed"}[q.status])}</p></div>
    {(q.status === "waiting" || q.status === "reading") && <Button variant="ghost" size="icon" aria-label={`Cancel ${q.name}`} onClick={() => cancel(q.id)}><X size={16} /></Button>}
  </div>)}</div>;
}