-- Optional Step 8 Connection Test (only run if your hosted database has zero tables yet)
-- Creates a simple `todos` table with RLS letting anyone read it, plus one sample row.

create table if not exists public.todos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  created_at timestamptz not null default now()
);

alter table public.todos enable row level security;

create policy "todos_public_read"
on public.todos
for select
using (true);

insert into public.todos (title)
values ('Connected VisionStack to Supabase!')
on conflict do nothing;
