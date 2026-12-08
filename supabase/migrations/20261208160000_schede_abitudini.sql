-- Schede delle abitudini (routine): raggruppano abitudini in sequenza, con tema, trigger e orario.
-- Una scheda con orario e giorni diventa un evento che si ripete nel calendario «Alfred prova».
-- Le abitudini ricevono tema, trigger, orari, durata dell'obiettivo e premio.

create table public.abitudini_schede (
  id uuid primary key default gen_random_uuid(),
  proprietario uuid not null default auth.uid() references auth.users(id) on delete cascade,
  titolo text not null check (length(trim(titolo)) > 0),
  tema text not null default '',
  descrizione text not null default '',
  trigger_testo text not null default '',
  trigger_ora time,
  ora_inizio time,
  ora_fine time,
  giorni smallint[] not null default '{1,2,3,4,5,6,7}', -- 1 = lunedì … 7 = domenica
  archiviata boolean not null default false,
  posizione integer not null default 0,
  -- evento che si ripete in Google Calendar (lo scrive solo la funzione riservata)
  google_evento_id text,
  google_etag text,
  in_calendario_dal date,
  allineato_il timestamptz,
  creato_il timestamptz not null default now(),
  aggiornato_il timestamptz not null default now(),
  check (ora_inizio is null or ora_fine is null or ora_fine > ora_inizio)
);

create trigger aggiorna_abitudini_schede before update on public.abitudini_schede
  for each row execute function public.tocca_aggiornato_il();

alter table public.abitudini_schede enable row level security;
create policy solo_proprietario on public.abitudini_schede for all to authenticated
  using (proprietario = (select auth.uid())) with check (proprietario = (select auth.uid()));
revoke all on public.abitudini_schede from anon;

alter table public.abitudini
  add column scheda_id uuid references public.abitudini_schede(id) on delete set null,
  add column ordine_scheda integer not null default 0,
  add column tema text not null default '',
  add column trigger_testo text not null default '',
  add column trigger_ora time,
  add column ora_inizio time,
  add column ora_fine time,
  add column durata_giorni integer not null default 90 check (durata_giorni between 1 and 3650),
  add column premio text not null default '',
  add constraint abitudini_orari check (ora_inizio is null or ora_fine is null or ora_fine > ora_inizio);
create index on public.abitudini (scheda_id);
