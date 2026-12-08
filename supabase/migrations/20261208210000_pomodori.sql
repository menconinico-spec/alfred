-- Pomodoro in Gestione del tempo: impostazioni (una riga per utente) e pomodori fatti, in sequenze.
create table public.pomodoro_impostazioni (
  id uuid primary key default gen_random_uuid(),
  proprietario uuid not null default auth.uid() unique references auth.users(id) on delete cascade,
  minuti_lavoro integer not null default 30 check (minuti_lavoro between 1 and 180),
  minuti_pausa integer not null default 5 check (minuti_pausa between 1 and 60),
  pomodori_sequenza integer not null default 4 check (pomodori_sequenza between 1 and 12),
  minuti_pausa_lunga integer not null default 15 check (minuti_pausa_lunga between 1 and 90),
  creato_il timestamptz not null default now(),
  aggiornato_il timestamptz not null default now()
);
create trigger aggiorna_pomodoro_impostazioni before update on public.pomodoro_impostazioni
  for each row execute function public.tocca_aggiornato_il();

create table public.pomodori (
  id uuid primary key default gen_random_uuid(),
  proprietario uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sequenza_id uuid not null,
  numero integer not null check (numero >= 1),
  totale integer not null check (totale >= numero),
  inizio timestamptz not null,
  minuti_lavoro integer not null check (minuti_lavoro between 1 and 180),
  minuti_pausa integer not null check (minuti_pausa between 1 and 90),
  stato text not null default 'in_corso' check (stato in ('in_corso', 'completato', 'interrotto')),
  creato_il timestamptz not null default now()
);
create index on public.pomodori (proprietario, inizio);

alter table public.pomodoro_impostazioni enable row level security;
alter table public.pomodori enable row level security;
create policy solo_proprietario on public.pomodoro_impostazioni for all to authenticated
  using (proprietario = (select auth.uid())) with check (proprietario = (select auth.uid()));
create policy solo_proprietario on public.pomodori for all to authenticated
  using (proprietario = (select auth.uid())) with check (proprietario = (select auth.uid()));
revoke all on public.pomodoro_impostazioni from anon;
revoke all on public.pomodori from anon;
