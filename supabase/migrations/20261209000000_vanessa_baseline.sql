-- Dra. Vanessa Gonçalves — migração-base COMPLETA para um projeto Supabase novo.
-- Cria tudo que o código precisa: tabelas, enum, funções RPC, RLS e o
-- bucket de fotos. As migrações seguintes (waitlist, salon_settings) são
-- idempotentes (IF NOT EXISTS) e complementam esta base.
-- Ordem de aplicação: esta (20261119...) roda antes das demais.

-- ============================ enum / tabelas ============================

create type if not exists public.app_role as enum ('admin', 'user');

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  client_name text not null,
  phone text not null,
  service text not null,
  variant text,
  price numeric not null default 0,
  duration_min integer not null default 60,
  booking_date date not null,
  booking_time text not null,
  answers jsonb not null default '{}'::jsonb,
  notes text,
  photo_path text,
  channel text not null default 'online',
  status text not null default 'pendente',
  created_at timestamptz not null default now()
);
create index if not exists bookings_date_time_idx on public.bookings (booking_date, booking_time);

create table if not exists public.agenda_blocks (
  id uuid primary key default gen_random_uuid(),
  block_date date not null,
  block_time text,
  reason text,
  created_at timestamptz not null default now()
);
create index if not exists agenda_blocks_date_idx on public.agenda_blocks (block_date);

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
create index if not exists waitlist_status_created_idx on public.waitlist (status, created_at desc);

create table if not exists public.salon_settings (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.cta_clicks (
  id uuid primary key default gen_random_uuid(),
  button text not null,
  created_at timestamptz not null default now()
);
create index if not exists cta_clicks_created_idx on public.cta_clicks (created_at desc);

create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  role public.app_role not null
);

-- ============================ funções RPC ============================

-- Papel do usuário (lida pelas server functions do painel). SECURITY DEFINER
-- para ler user_roles mesmo com RLS ativo.
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = _role
  );
$$;

-- Horários ocupados de um dia (só hora + duração, nenhum dado pessoal).
-- Junta agendamentos ativos com os bloqueios da agenda: bloqueio de dia
-- inteiro vira um bloco 00:00/1440; bloqueio de horário vira 30 min.
create or replace function public.busy_slots(_date date)
returns table (booking_time text, duration_min integer)
language sql
stable
security definer
set search_path = public
as $$
  select booking_time, duration_min
  from public.bookings
  where booking_date = _date
    and status <> 'cancelado'
  union all
  select coalesce(block_time, '00:00'), case when block_time is null then 1440 else 30 end
  from public.agenda_blocks
  where block_date = _date;
$$;

-- ============================ RLS ============================

alter table public.bookings enable row level security;
alter table public.agenda_blocks enable row level security;
alter table public.waitlist enable row level security;
alter table public.salon_settings enable row level security;
alter table public.cta_clicks enable row level security;
alter table public.user_roles enable row level security;

-- Agendamento pelo site (visitante): só inserir como pendente, com os
-- mesmos limites do app (nome/telefone/serviço, preço 0–10000, duração
-- 15–720 min, data não passada, foto no padrão YYYY-MM-DD/uuid.ext).
drop policy if exists "anyone can create booking" on public.bookings;
create policy "anyone can create booking" on public.bookings for insert to anon, authenticated
with check (
  status = 'pendente'
  and channel in ('online', 'ia')
  and char_length(client_name) between 1 and 120
  and char_length(phone) between 8 and 30
  and char_length(service) between 1 and 120
  and (variant is null or char_length(variant) <= 200)
  and (notes is null or char_length(notes) <= 2000)
  and price >= 0 and price <= 10000
  and duration_min between 15 and 720
  and booking_date >= current_date - 1
  and booking_time ~ '^[0-2][0-9]:[0-5][0-9]$'
  and (photo_path is null or photo_path ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}/[0-9a-f-]{36}\.[a-z0-9]{1,5}$')
);

-- Lista de espera: qualquer visitante pode entrar; só a dona (service role) lê/atualiza.
drop policy if exists "waitlist_insert_anon" on public.waitlist;
create policy "waitlist_insert_anon" on public.waitlist for insert to anon
with check (true);

-- Métricas de clique: qualquer visitante registra só o botão clicado.
drop policy if exists "cta_clicks_insert_anon" on public.cta_clicks;
create policy "cta_clicks_insert_anon" on public.cta_clicks for insert to anon, authenticated
with check (char_length(button) between 1 and 60);

-- Bloqueios da agenda: só a dona logada (authenticated) gerencia.
drop policy if exists "agenda_blocks_admin_all" on public.agenda_blocks;
create policy "agenda_blocks_admin_all" on public.agenda_blocks for all to authenticated
using (public.has_role(auth.uid(), 'admin'))
with check (public.has_role(auth.uid(), 'admin'));

-- salon_settings e user_roles: sem políticas para anon/authenticated —
-- só o service role (server functions) acessa.

-- ============================ storage: fotos (legado — o site não faz upload de fotos) ============================
-- (o bucket interno foi renomeado para `vanessa-photos`; nada no site faz upload de fotos — o bucket existe por compatibilidade com o conjunto de migrações)

insert into storage.buckets (id, name, public)
values ('vanessa-photos', 'vanessa-photos', false)
on conflict (id) do nothing;

-- Upload público de foto (padrão YYYY-MM-DD/uuid.ext) — legado; o site não usa upload.
drop policy if exists "anyone can upload hair photos" on storage.objects;
create policy "anyone can upload hair photos" on storage.objects for insert to anon, authenticated
with check (
  bucket_id = 'vanessa-photos'
  and name ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}/[0-9a-f-]{36}\.[a-z0-9]{1,5}$'
);
