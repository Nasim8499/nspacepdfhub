-- Baseline schema for the AI document studio.
-- Idempotent: every statement is guarded so it also runs cleanly on a database
-- that was initialized before the migration journal was reset.

create table if not exists public.studio_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  name text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.studio_preferences (
  user_id uuid primary key default auth.uid(),
  payload jsonb not null default '{}'::jsonb
);

create table if not exists public.studio_ai_blocks (
  user_id uuid primary key,
  reason text not null,
  created_at timestamptz not null default now()
);

alter table public.studio_projects enable row level security;
alter table public.studio_preferences enable row level security;
alter table public.studio_ai_blocks enable row level security;

grant select, insert, update, delete on public.studio_projects to authenticated;
grant select, insert, update, delete on public.studio_preferences to authenticated;
grant select, insert, update, delete on public.studio_ai_blocks to authenticated;
grant all on public.studio_projects to service_role;
grant all on public.studio_preferences to service_role;
grant all on public.studio_ai_blocks to service_role;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'studio_projects' and policyname = 'Own studio projects'
  ) then
    execute $p$ create policy "Own studio projects" on public.studio_projects
      for all to authenticated
      using (auth.uid() = user_id) with check (auth.uid() = user_id) $p$;
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'studio_preferences' and policyname = 'Own studio preferences'
  ) then
    execute $p$ create policy "Own studio preferences" on public.studio_preferences
      for all to authenticated
      using (auth.uid() = user_id) with check (auth.uid() = user_id) $p$;
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'studio_ai_blocks' and policyname = 'Read own AI block'
  ) then
    execute $p$ create policy "Read own AI block" on public.studio_ai_blocks
      for select to authenticated
      using (auth.uid() = user_id) $p$;
  end if;
end $$;
