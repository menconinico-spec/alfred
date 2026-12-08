-- Titoli raggiunti (un titolo raggiunto non si perde) e spazio privato per i file audio della voce di Alfred.

create table public.titoli_raggiunti (
  id uuid primary key default gen_random_uuid(),
  proprietario uuid not null default auth.uid() references auth.users(id) on delete cascade,
  chiave text not null,           -- 'generale', 'area:<tema>' oppure 'abitudine:<id>'
  gradino integer not null check (gradino between 1 and 12),
  titolo text not null,
  nome text not null default '',  -- nome dell'abitudine o dell'area al momento del traguardo
  raggiunto_il timestamptz not null default now(),
  unique (proprietario, chiave, gradino)
);
create index on public.titoli_raggiunti (proprietario, chiave);

alter table public.titoli_raggiunti enable row level security;
create policy solo_proprietario on public.titoli_raggiunti for all to authenticated
  using (proprietario = (select auth.uid())) with check (proprietario = (select auth.uid()));
revoke all on public.titoli_raggiunti from anon;

-- File audio registrati (saluti, complimenti, pomodoro): cartella privata dell'utilizzatore, <id utente>/<nome>.mp3.
-- Li carica il programma voci/carica_voci.mjs dalla cartella privata accoglienza/; la pagina li legge soltanto.
insert into storage.buckets (id, name, public) values ('voci', 'voci', false) on conflict (id) do nothing;
create policy voci_lettura_proprietario on storage.objects for select to authenticated
  using (bucket_id = 'voci' and (storage.foldername(name))[1] = (select auth.uid())::text);
