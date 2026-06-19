-- Esquema Postgres para Libro Studio (sección 3.1 de la especificación).
-- Ejecútalo en el editor SQL de Supabase. Incluye RLS por usuario.

create extension if not exists "pgcrypto";

-- Perfil de usuario (espejo de auth.users)
create table if not exists public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  auth_provider text,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  slug text not null,
  storage_mode text not null default 'local' check (storage_mode in ('local','github','drive')),
  github_repo_full_name text,
  drive_folder_id text,
  default_provider text default 'deepseek',
  default_model text default 'deepseek-chat',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  path text not null,
  type text not null default 'note',
  title text,
  content text default '',
  last_commit_sha text,
  word_count int default 0,
  "order" int,
  updated_at timestamptz not null default now(),
  unique (project_id, path)
);

create table if not exists public.relations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  from_file_id uuid not null references public.files (id) on delete cascade,
  to_file_id uuid not null references public.files (id) on delete cascade,
  relation_type text not null default 'link'
);

create table if not exists public.ai_providers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null,
  api_key text, -- recomendado: cifrar con pgsodium / Vault
  created_at timestamptz not null default now()
);

create table if not exists public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  provider text not null,
  model text not null,
  prompt_tokens int default 0,
  completion_tokens int default 0,
  input_cost numeric(12,6) default 0,
  output_cost numeric(12,6) default 0,
  total_cost numeric(12,6) default 0,
  created_at timestamptz not null default now()
);

-- Índices útiles
create index if not exists idx_projects_user on public.projects (user_id);
create index if not exists idx_files_project on public.files (project_id);
create index if not exists idx_usage_user on public.ai_usage_logs (user_id);

-- Row Level Security
alter table public.users enable row level security;
alter table public.projects enable row level security;
alter table public.files enable row level security;
alter table public.relations enable row level security;
alter table public.ai_providers enable row level security;
alter table public.ai_usage_logs enable row level security;

-- Políticas: cada usuario solo ve lo suyo
create policy "own profile" on public.users
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "own projects" on public.projects
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own files" on public.files
  for all using (
    exists (select 1 from public.projects p
            where p.id = files.project_id and p.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.projects p
            where p.id = files.project_id and p.user_id = auth.uid())
  );

create policy "own relations" on public.relations
  for all using (
    exists (select 1 from public.projects p
            where p.id = relations.project_id and p.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.projects p
            where p.id = relations.project_id and p.user_id = auth.uid())
  );

create policy "own providers" on public.ai_providers
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own usage" on public.ai_usage_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
