import { useQuery } from "@tanstack/react-query";
import { Database, RefreshCw } from "lucide-react";
import { checkDatabaseHealth } from "@/lib/health.functions";

export function useDbHealth() {
  return useQuery({ queryKey: ["db-health"], queryFn: () => checkDatabaseHealth(), refetchInterval: 60_000, retry: false });
}

export function DbHealthBadge({ compact }: { compact?: boolean }) {
  const { data, isFetching, isError, refetch } = useDbHealth();
  const ok = data?.ok && !isError;
  const label = isFetching && !data ? "Checking database…" : ok ? `Database online${data?.latencyMs != null ? ` · ${data.latencyMs}ms` : ""}` : "Database unavailable";
  return (
    <button onClick={() => void refetch()} title={isError ? "Health check failed to run" : data?.message} className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs transition hover:bg-foreground/5 ${ok ? "text-muted-foreground" : "text-destructive"}`}>
      <span className="relative flex h-2 w-2"><span className={`absolute inline-flex h-full w-full rounded-full ${ok ? "animate-ping bg-success/60" : "bg-destructive/60"}`} /><span className={`relative inline-flex h-2 w-2 rounded-full ${ok ? "bg-success" : "bg-destructive"}`} /></span>
      {!compact && <Database size={13} />}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <RefreshCw size={12} className={isFetching ? "animate-spin" : "opacity-50"} />
    </button>
  );
}

export function DbHealthCard() {
  const { data, isFetching, isError, refetch } = useDbHealth();
  const ok = data?.ok && !isError;
  return (
    <div className={`rounded-lg border p-4 ${ok ? "bg-card" : "border-destructive/40 bg-destructive/5"}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="font-medium">Database connection</div>
        <button onClick={() => void refetch()} className="text-xs text-primary">{isFetching ? "Checking…" : "Check now"}</button>
      </div>
      <p className={`mt-1 text-sm ${ok ? "text-muted-foreground" : "text-destructive"}`}>
        {isError ? "The health check could not run. The server may be offline." : data ? data.message : "Checking…"}
        {data?.latencyMs != null && ok ? ` · ${data.latencyMs}ms` : ""}
      </p>
      {!ok && data && <p className="mt-2 text-xs text-muted-foreground">Saved library and editor autosave keep working on this device; cloud sync and sign-in need the database.</p>}
    </div>
  );
}
