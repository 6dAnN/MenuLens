-- MenuLens 数据库结构
-- 在 Supabase 控制台 SQL Editor 中执行本文件

create table if not exists public.analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  type text not null check (type in ('menu', 'dish', 'recipe', 'reviews')),
  title text not null default '',
  input jsonb not null default '{}',
  result jsonb not null,
  created_at timestamptz not null default now()
);

-- 老版本数据库升级：允许保存真实评价记录
alter table public.analyses drop constraint if exists analyses_type_check;
alter table public.analyses
  add constraint analyses_type_check
  check (type in ('menu', 'dish', 'recipe', 'reviews'));

-- 行级安全：用户只能读写自己的记录
alter table public.analyses enable row level security;

drop policy if exists "users read own analyses" on public.analyses;
create policy "users read own analyses"
  on public.analyses for select
  using (auth.uid() = user_id);

drop policy if exists "users insert own analyses" on public.analyses;
create policy "users insert own analyses"
  on public.analyses for insert
  with check (auth.uid() = user_id);

drop policy if exists "users update own analyses" on public.analyses;
create policy "users update own analyses"
  on public.analyses for update
  using (auth.uid() = user_id);

drop policy if exists "users delete own analyses" on public.analyses;
create policy "users delete own analyses"
  on public.analyses for delete
  using (auth.uid() = user_id);

create index if not exists analyses_user_created_idx
  on public.analyses (user_id, created_at desc);

-- 用户口味档案
create table if not exists public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  people text not null default '2',
  budget text not null default '',
  taste text not null default '',
  notes text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "users read own profile" on public.profiles;
create policy "users read own profile"
  on public.profiles for select
  using (auth.uid() = user_id);

drop policy if exists "users insert own profile" on public.profiles;
create policy "users insert own profile"
  on public.profiles for insert
  with check (auth.uid() = user_id);

drop policy if exists "users update own profile" on public.profiles;
create policy "users update own profile"
  on public.profiles for update
  using (auth.uid() = user_id);

-- 识别纠错反馈
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  analysis_id uuid references public.analyses on delete cascade,
  original text not null,
  correction text not null,
  created_at timestamptz not null default now()
);

alter table public.feedback enable row level security;

drop policy if exists "users read own feedback" on public.feedback;
create policy "users read own feedback"
  on public.feedback for select
  using (auth.uid() = user_id);

drop policy if exists "users insert own feedback" on public.feedback;
create policy "users insert own feedback"
  on public.feedback for insert
  with check (auth.uid() = user_id);

create index if not exists feedback_user_created_idx
  on public.feedback (user_id, created_at desc);

-- 饮食日记：按本地日期记录每日摄入
create table if not exists public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  analysis_id uuid references public.analyses on delete set null,
  entry_date date not null default current_date,
  title text not null,
  calories integer not null check (calories >= 0 and calories <= 10000),
  note text not null default '',
  source text not null default 'manual' check (source in ('manual', 'dish')),
  created_at timestamptz not null default now()
);

alter table public.diary_entries enable row level security;

drop policy if exists "users read own diary entries" on public.diary_entries;
create policy "users read own diary entries"
  on public.diary_entries for select
  using (auth.uid() = user_id);

drop policy if exists "users insert own diary entries" on public.diary_entries;
create policy "users insert own diary entries"
  on public.diary_entries for insert
  with check (auth.uid() = user_id);

drop policy if exists "users update own diary entries" on public.diary_entries;
create policy "users update own diary entries"
  on public.diary_entries for update
  using (auth.uid() = user_id);

drop policy if exists "users delete own diary entries" on public.diary_entries;
create policy "users delete own diary entries"
  on public.diary_entries for delete
  using (auth.uid() = user_id);

create index if not exists diary_entries_user_date_idx
  on public.diary_entries (user_id, entry_date desc);

-- 只读分享快照：公开页面不直接读取 analyses，避免暴露用户字段
create table if not exists public.shared_analyses (
  token text primary key,
  analysis_id uuid not null unique references public.analyses on delete cascade,
  type text not null,
  title text not null,
  input jsonb not null default '{}',
  result jsonb not null,
  created_at timestamptz not null,
  shared_at timestamptz not null default now()
);

alter table public.shared_analyses enable row level security;

-- 聚餐投票：匿名访客只能通过 RPC 凭分享 token 读写
create table if not exists public.share_votes (
  id uuid primary key default gen_random_uuid(),
  token text not null references public.shared_analyses(token) on delete cascade,
  dish text not null,
  voter text not null,
  created_at timestamptz not null default now(),
  unique (token, dish, voter)
);

alter table public.share_votes enable row level security;

create index if not exists share_votes_token_idx
  on public.share_votes (token, dish);

drop policy if exists "public read shared analyses" on public.shared_analyses;
drop policy if exists "owners read shared analyses" on public.shared_analyses;
create policy "owners read shared analyses"
  on public.shared_analyses for select
  using (
    exists (
      select 1 from public.analyses
      where analyses.id = shared_analyses.analysis_id
        and analyses.user_id = auth.uid()
    )
  );

drop policy if exists "owners insert shared analyses" on public.shared_analyses;
create policy "owners insert shared analyses"
  on public.shared_analyses for insert
  with check (
    exists (
      select 1 from public.analyses
      where analyses.id = shared_analyses.analysis_id
        and analyses.user_id = auth.uid()
    )
  );

drop policy if exists "owners update shared analyses" on public.shared_analyses;
create policy "owners update shared analyses"
  on public.shared_analyses for update
  using (
    exists (
      select 1 from public.analyses
      where analyses.id = shared_analyses.analysis_id
        and analyses.user_id = auth.uid()
    )
  );

drop policy if exists "owners delete shared analyses" on public.shared_analyses;
create policy "owners delete shared analyses"
  on public.shared_analyses for delete
  using (
    exists (
      select 1 from public.analyses
      where analyses.id = shared_analyses.analysis_id
        and analyses.user_id = auth.uid()
    )
  );

-- 公开页面只能凭 token 读取单个分享快照，不能枚举分享表
create or replace function public.get_shared_analysis(share_token text)
returns table (
  token text,
  type text,
  title text,
  input jsonb,
  result jsonb,
  created_at timestamptz,
  shared_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select
    shared_analyses.token,
    shared_analyses.type,
    shared_analyses.title,
    shared_analyses.input,
    shared_analyses.result,
    shared_analyses.created_at,
    shared_analyses.shared_at
  from public.shared_analyses
  where shared_analyses.token = share_token
  limit 1;
$$;

create or replace function public.get_share_votes(p_token text)
returns table (
  dish text,
  votes bigint,
  voters text[]
)
language sql
security definer
set search_path = public
as $$
  select
    share_votes.dish,
    count(*)::bigint as votes,
    array_agg(share_votes.voter order by share_votes.created_at) as voters
  from public.share_votes
  where share_votes.token = p_token
  group by share_votes.dish
  order by votes desc, share_votes.dish;
$$;

create or replace function public.cast_share_vote(
  p_token text,
  p_dish text,
  p_voter text,
  p_voted boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.shared_analyses where token = p_token) then
    raise exception '分享链接不存在';
  end if;

  if p_voted then
    insert into public.share_votes (token, dish, voter)
    values (p_token, left(trim(p_dish), 80), left(trim(p_voter), 30))
    on conflict (token, dish, voter) do nothing;
  else
    delete from public.share_votes
    where token = p_token
      and dish = left(trim(p_dish), 80)
      and voter = left(trim(p_voter), 30);
  end if;
end;
$$;

-- 授权应用角色访问
grant select, insert, update, delete on public.analyses to authenticated;
grant select on public.analyses to anon;
grant all on public.analyses to service_role;
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
grant select, insert on public.feedback to authenticated;
grant all on public.feedback to service_role;
grant select, insert, update, delete on public.diary_entries to authenticated;
grant all on public.diary_entries to service_role;
revoke select on public.shared_analyses from anon;
grant select, insert, update, delete on public.shared_analyses to authenticated;
grant all on public.shared_analyses to service_role;
revoke all on public.share_votes from anon;
revoke all on public.share_votes from authenticated;
grant all on public.share_votes to service_role;
grant execute on function public.get_shared_analysis(text) to anon;
grant execute on function public.get_shared_analysis(text) to authenticated;
grant execute on function public.get_share_votes(text) to anon;
grant execute on function public.get_share_votes(text) to authenticated;
grant execute on function public.cast_share_vote(text, text, text, boolean) to anon;
grant execute on function public.cast_share_vote(text, text, text, boolean) to authenticated;
