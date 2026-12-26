-- 纸间笔记 Supabase 建表 SQL
-- 用途：在 Supabase 控制台 SQL Editor 中整段执行一次。
-- 数据模型：一篇笔记一行，payload 为完整 JSON（标题/页面/手写笔画/思维导图/标签等）；
-- 文件夹以特殊行 id = '__folders__' 存放在同一张表。
-- 前端（app.js）使用 anon key + 登录用户 JWT 访问，RLS 保证只能读写自己的行。

create table if not exists public.notes (
  id         text primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  payload    jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists notes_user_idx on public.notes (user_id);

alter table public.notes enable row level security;

drop policy if exists "own notes select" on public.notes;
create policy "own notes select" on public.notes
  for select using (auth.uid() = user_id);

drop policy if exists "own notes insert" on public.notes;
create policy "own notes insert" on public.notes
  for insert with check (auth.uid() = user_id);

drop policy if exists "own notes update" on public.notes;
create policy "own notes update" on public.notes
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own notes delete" on public.notes;
create policy "own notes delete" on public.notes
  for delete using (auth.uid() = user_id);

-- 可选：图片云存储桶（当前版本图片以 base64 存 payload，量大时可迁移到 Storage）
-- insert into storage.buckets (id, name, public) values ('note-images', 'note-images', false)
--   on conflict (id) do nothing;
