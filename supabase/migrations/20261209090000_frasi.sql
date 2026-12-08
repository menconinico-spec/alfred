-- Frasi del giorno: le frasi scritte dall'utilizzatore (solo nel suo archivio), le preferite e quelle già uscite.
create table public.frasi_mie (
  id uuid primary key default gen_random_uuid(),
  proprietario uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tema text not null check (tema in ('Corpo', 'Mente', 'Spirito', 'Business', 'Produttività')),
  testo text not null check (length(trim(testo)) > 0),
  autore text not null default '',
  creato_il timestamptz not null default now()
);
create table public.frasi_preferite (
  id uuid primary key default gen_random_uuid(),
  proprietario uuid not null default auth.uid() references auth.users(id) on delete cascade,
  frase_id text not null,       -- id della frase del file (es. «me-007») oppure «mia:<id>»
  creato_il timestamptz not null default now(),
  unique (proprietario, frase_id)
);
create table public.frasi_del_giorno (
  id uuid primary key default gen_random_uuid(),
  proprietario uuid not null default auth.uid() references auth.users(id) on delete cascade,
  giorno date not null,
  tema text not null,
  frase_id text not null,
  creato_il timestamptz not null default now(),
  unique (proprietario, giorno, tema)  -- la stessa frase per tutto il giorno, su ogni dispositivo
);
do $$ declare t text; begin
  foreach t in array array['frasi_mie', 'frasi_preferite', 'frasi_del_giorno'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy solo_proprietario on public.%I for all to authenticated using (proprietario = (select auth.uid())) with check (proprietario = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;
