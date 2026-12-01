-- ============================================================================
--  VnMusic · Esquema Supabase
--  Corre este ficheiro no SQL Editor do teu projeto Supabase.
--  É idempotente: pode ser corrido mais do que uma vez.
-- ============================================================================

-- ---------------------------------------------------------------- tabelas ---

create table if not exists public.tracks (
  id text primary key,
  title text not null default 'Sem título',
  artist text not null default 'Artista desconhecido',
  album text not null default 'Sem álbum',
  year text,
  duration double precision not null default 0,
  file_name text not null default '',
  file_size bigint not null default 0,
  mime text not null default 'audio/mpeg',
  added_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  audio_url text,
  cover_url text,
  has_cover boolean not null default false
);

-- Acrescenta colunas que faltem em tabelas já existentes.
alter table public.tracks add column if not exists title text;
alter table public.tracks add column if not exists artist text;
alter table public.tracks add column if not exists album text;
alter table public.tracks add column if not exists year text;
alter table public.tracks add column if not exists duration double precision;
alter table public.tracks add column if not exists file_name text;
alter table public.tracks add column if not exists file_size bigint;
alter table public.tracks add column if not exists mime text;
alter table public.tracks add column if not exists added_at bigint;
alter table public.tracks add column if not exists audio_url text;
alter table public.tracks add column if not exists cover_url text;
alter table public.tracks add column if not exists has_cover boolean default false;

create table if not exists public.playlists (
  id text primary key,
  name text not null default 'Nova playlist',
  description text not null default '',
  track_ids text[] not null default '{}',
  tone integer not null default 0,
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

alter table public.playlists add column if not exists name text;
alter table public.playlists add column if not exists description text;
alter table public.playlists add column if not exists track_ids text[];
alter table public.playlists add column if not exists tone integer;
alter table public.playlists add column if not exists created_at bigint;
alter table public.playlists add column if not exists updated_at bigint;

-- Preenche valores em falta, para linhas antigas não bloquearem a app.
update public.tracks set added_at = (extract(epoch from now()) * 1000)::bigint where added_at is null;
update public.playlists set created_at = (extract(epoch from now()) * 1000)::bigint where created_at is null;
update public.playlists set updated_at = (extract(epoch from now()) * 1000)::bigint where updated_at is null;

-- --------------------------------------------------------------- acessos ---

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.tracks to anon, authenticated;
grant select, insert, update, delete on public.playlists to anon, authenticated;

alter table public.tracks enable row level security;
alter table public.playlists enable row level security;

drop policy if exists "vnmusic tracks read" on public.tracks;
create policy "vnmusic tracks read" on public.tracks
  for select using (true);

drop policy if exists "vnmusic tracks insert" on public.tracks;
create policy "vnmusic tracks insert" on public.tracks
  for insert with check (true);

drop policy if exists "vnmusic tracks update" on public.tracks;
create policy "vnmusic tracks update" on public.tracks
  for update using (true) with check (true);

drop policy if exists "vnmusic tracks delete" on public.tracks;
create policy "vnmusic tracks delete" on public.tracks
  for delete using (true);

drop policy if exists "vnmusic playlists read" on public.playlists;
create policy "vnmusic playlists read" on public.playlists
  for select using (true);

drop policy if exists "vnmusic playlists insert" on public.playlists;
create policy "vnmusic playlists insert" on public.playlists
  for insert with check (true);

drop policy if exists "vnmusic playlists update" on public.playlists;
create policy "vnmusic playlists update" on public.playlists
  for update using (true) with check (true);

drop policy if exists "vnmusic playlists delete" on public.playlists;
create policy "vnmusic playlists delete" on public.playlists
  for delete using (true);

-- ---------------------------------------------------------------- storage ---

insert into storage.buckets (id, name, public)
values ('musicas', 'musicas', true)
on conflict (id) do update set public = true;

drop policy if exists "vnmusic storage read" on storage.objects;
create policy "vnmusic storage read" on storage.objects
  for select using (bucket_id = 'musicas');

drop policy if exists "vnmusic storage upload" on storage.objects;
create policy "vnmusic storage upload" on storage.objects
  for insert with check (bucket_id = 'musicas');

drop policy if exists "vnmusic storage update" on storage.objects;
create policy "vnmusic storage update" on storage.objects
  for update using (bucket_id = 'musicas') with check (bucket_id = 'musicas');

drop policy if exists "vnmusic storage delete" on storage.objects;
create policy "vnmusic storage delete" on storage.objects
  for delete using (bucket_id = 'musicas');

-- --------------------------------------------------------------- realtime ---
-- Necessário para as alterações aparecerem imediatamente noutros aparelhos.

do $$
begin
  begin
    alter publication supabase_realtime add table public.tracks;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.playlists;
  exception when duplicate_object then null;
  end;
end $$;

-- ============================================================================
--  NOTA DE SEGURANÇA
--  Estas políticas deixam o bucket e as tabelas abertos a quem tenha o URL e
--  a chave pública do projeto. Para uso pessoal é aceitável, mas mantém o
--  repositório e o URL privados. Para vários utilizadores, adiciona Supabase
--  Auth e políticas baseadas em auth.uid().
-- ============================================================================
