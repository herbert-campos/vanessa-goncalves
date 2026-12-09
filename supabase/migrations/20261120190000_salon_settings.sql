-- Frente 2 — Pós-atendimento: configurações do salão.
-- Chave/valor simples (ex.: link de avaliação do Google). Só a Área da
-- Dona, via service role, lê e grava. O link começa vazio: nenhuma
-- URL é inventada aqui.
create table if not exists public.salon_settings (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.salon_settings enable row level security;
-- Sem políticas para anon/authenticated: só o service role (server functions) acessa.
