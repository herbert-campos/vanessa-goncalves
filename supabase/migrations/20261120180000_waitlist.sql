-- Frente 1 — Lista de espera inteligente.
-- Tabela própria para as entradas da lista de espera. A identidade da
-- cliente é o WhatsApp (phone); o nome é preenchido a partir de
-- agendamentos anteriores.
create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  client_name text not null,
  phone text not null,
  service text not null,
  day_preference date,
  period_preference text not null default 'Qualquer',
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists waitlist_status_created_idx
  on public.waitlist (status, created_at desc);

alter table public.waitlist enable row level security;

-- Qualquer visitante pode entrar na lista de espera, mas não pode
-- listar, alterar ou apagar entradas (só a Área da Dona, via
-- service role, lê e atualiza a tabela).
create policy "waitlist_insert_anon"
  on public.waitlist for insert to anon
  with check (true);
