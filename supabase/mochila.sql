-- La mochila de cada cuenta y los dibujos que hacen los jugadores.
-- Pendiente de aplicar en Supabase ANTES de publicar: SQL Editor -> pegar y ejecutar (se puede repetir sin problema).
-- Solo el servidor del juego (con la service role key) puede leer y escribir: RLS activado y sin políticas.
create table if not exists public.mochilas (
  uid text primary key,
  slots jsonb not null default '[]'::jsonb,
  visto timestamptz not null default now()
);
create table if not exists public.dibujos (
  id text primary key,
  de text not null,
  tipo text not null check (tipo in ('dibujo', 'borrador')),
  datos text not null,
  creado timestamptz not null default now()
);
create index if not exists dibujos_de on public.dibujos (de);
alter table public.mochilas enable row level security;
alter table public.dibujos enable row level security;
