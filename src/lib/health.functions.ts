import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";

// Verifies the database answers a real query. Returns no row data.
export const checkDatabaseHealth = createServerFn({ method: "GET" }).handler(async () => {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_PUBLISHABLE_KEY;
  const checkedAt = new Date().toISOString();
  if (!url || !key) return { ok: false, latencyMs: null as number | null, message: "Database connection is not configured.", checkedAt };
  const started = Date.now();
  try {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error } = await db.from("studio_projects").select("id", { head: true, count: "exact" }).limit(1);
    const latencyMs = Date.now() - started;
    if (error) return { ok: false, latencyMs, message: `Database unavailable: ${error.message}`, checkedAt };
    return { ok: true, latencyMs, message: "Database connected", checkedAt };
  } catch (e) {
    return { ok: false, latencyMs: null, message: `Database unreachable: ${e instanceof Error ? e.message : "unknown error"}`, checkedAt };
  }
});
