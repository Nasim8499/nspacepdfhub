import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

export const listProjects = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.from("studio_projects").select("id,name,payload,updated_at").order("updated_at", { ascending: false });
  if (error) throw new Error(error.message); return data;
});
export const saveProject = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((data: { id: string; name: string; payload: Json }) => data).handler(async ({ data, context }) => {
  const { error } = await context.supabase.from("studio_projects").upsert({ ...data, payload: (data.payload ?? {}) as NonNullable<typeof data.payload>, user_id: context.userId, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message); return { ok: true };
});
export const removeProject = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((data: { id: string }) => data).handler(async ({ data, context }) => {
  const { error } = await context.supabase.from("studio_projects").delete().eq("id", data.id); if (error) throw new Error(error.message); return { ok: true };
});
export const getPreferences = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => { const { data, error } = await context.supabase.from("studio_preferences").select("payload").eq("user_id", context.userId).maybeSingle(); if (error) throw new Error(error.message); return data?.payload || null; });
export const savePreferences = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((data: { payload: Json }) => data).handler(async ({ data, context }) => { const { error } = await context.supabase.from("studio_preferences").upsert({ user_id: context.userId, payload: (data.payload ?? {}) as NonNullable<typeof data.payload> }); if (error) throw new Error(error.message); return { ok: true }; });