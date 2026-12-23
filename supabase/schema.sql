-- MenuLens 数据库结构
-- 在 Supabase 控制台 SQL Editor 中执行本文件

create table if not exists public.analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  type text not null check (type in ('menu', 'dish', 'recipe')),
  title text not null default '',
  input jsonb not null default '{}',
  result jsonb not null,
  created_at timestamptz not null default now()
);

-- 行级安全：用户只能读写自己的记录
alter table public.analyses enable row level security;

create policy "users read own analyses"
  on public.analyses for select
  using (auth.uid() = user_id);

create policy "users insert own analyses"
  on public.analyses for insert
  with check (auth.uid() = user_id);

create policy "users update own analyses"
  on public.analyses for update
  using (auth.uid() = user_id);

create policy "users delete own analyses"
  on public.analyses for delete
  using (auth.uid() = user_id);

create index if not exists analyses_user_created_idx
  on public.analyses (user_id, created_at desc);

-- 授权应用角色访问
grant select, insert, update, delete on public.analyses to authenticated;
grant select on public.analyses to anon;
grant all on public.analyses to service_role;
