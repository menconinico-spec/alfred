-- Macro obiettivi delle abitudini: traguardi grandi, sempre visibili in cima alla pagina Abitudini e nella schermata principale.
-- Il raggiungimento si misura in uno di quattro modi (misura) e può avere una scadenza.

create table public.macro_obiettivi (
  id uuid primary key default gen_random_uuid(),
  proprietario uuid not null default auth.uid() references auth.users(id) on delete cascade,
  titolo text not null check (length(trim(titolo)) > 0),
  descrizione text not null default '',
  tema text not null default '',
  premio text not null default '',
  -- 'numero': un numero da raggiungere (valore aggiornato a mano su traguardo).
  -- 'serie': giorni di fila senza mancare le abitudini collegate (traguardo = giorni).
  -- 'percentuale': percentuale delle abitudini collegate rispettate entro la scadenza (traguardo = percentuale minima).
  -- 'manuale': raggiunto quando lo segna l'utilizzatore.
  misura text not null default 'manuale' check (misura in ('numero', 'serie', 'percentuale', 'manuale')),
  traguardo numeric check (traguardo is null or traguardo > 0),
  valore numeric check (valore is null or valore >= 0), -- solo per 'numero'; vuoto = non ancora indicato, mai zero inventato
  unita text not null default '',
  abitudini uuid[] not null default '{}', -- abitudini collegate
  inizio date not null default current_date,
  scadenza date,
  raggiunto_il date, -- resta anche se poi la serie si interrompe: un traguardo raggiunto non si perde
  archiviato boolean not null default false,
  posizione integer not null default 0,
  creato_il timestamptz not null default now(),
  aggiornato_il timestamptz not null default now(),
  check (misura <> 'percentuale' or (traguardo <= 100 and scadenza is not null)),
  check (scadenza is null or scadenza >= inizio)
);

create trigger aggiorna_macro_obiettivi before update on public.macro_obiettivi
  for each row execute function public.tocca_aggiornato_il();

alter table public.macro_obiettivi enable row level security;
create policy solo_proprietario on public.macro_obiettivi for all to authenticated
  using (proprietario = (select auth.uid())) with check (proprietario = (select auth.uid()));
revoke all on public.macro_obiettivi from anon;
