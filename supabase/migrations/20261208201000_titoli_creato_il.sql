-- La pagina legge ogni tabella ordinando anche per creato_il.
alter table public.titoli_raggiunti add column creato_il timestamptz not null default now();
