-- Run once in the Supabase SQL Editor for the Junto Memory project.
create extension if not exists vector with schema extensions;

create table if not exists public.junto_documents (
  id text primary key,
  source text not null,
  chunk integer not null,
  text text not null,
  kind text not null default 'repository_file',
  category text,
  tags text[] not null default '{}',
  embedding extensions.vector(768) not null,
  updated_at timestamptz not null default now()
);

create index if not exists junto_documents_source_idx
  on public.junto_documents(source);

create table if not exists public.junto_memories (
  id text primary key,
  content text not null,
  category text not null,
  source text not null,
  tags text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- API connects with the Supabase database connection string. Keep credentials private.
