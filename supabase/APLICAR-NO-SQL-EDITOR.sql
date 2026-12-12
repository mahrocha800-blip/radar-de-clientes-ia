-- RADAR DE CLIENTES IA — schema inicial (Fase 2)
-- Decisão da Mah (2026-12-12): usar o projeto Supabase existente
-- "licita-facil-ia" (ref ldgmirpnmsnezuepnibw) com tabelas separadas,
-- porque o plano Free permite só 2 projetos ativos (licita-facil-ia e
-- konekta). Todas as tabelas têm prefixo radar_ e NÃO tocam em nenhuma
-- tabela do Licita Fácil IA / RH DIGITAL.
-- Aplicar no SQL Editor do Supabase. Idempotente: pode rodar de novo.
-- RLS ligado em todas as tabelas: cada usuário só enxerga os próprios dados.

create extension if not exists pgcrypto;

-- Perfis de usuário do Radar (ligados ao Supabase Auth compartilhado)
create table if not exists public.radar_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  plan text not null default 'gratuito' check (plan in ('gratuito', 'pro', 'premium')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Administradores do Radar
create table if not exists public.radar_admin_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'admin',
  created_at timestamptz not null default now()
);

-- Negócios cadastrados pelo usuário
create table if not exists public.radar_businesses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  city text,
  audience text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Produtos e serviços do negócio
create table if not exists public.radar_products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.radar_businesses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  description text,
  price_cents integer not null default 0 check (price_cents >= 0),
  created_at timestamptz not null default now()
);

-- Planos e assinaturas (cobrança ativada só após auditoria/autorização)
create table if not exists public.radar_plans (
  id text primary key,
  name text not null,
  price_cents integer not null default 0,
  search_limit integer not null default 0,
  prospect_limit integer not null default 0
);

insert into public.radar_plans (id, name, price_cents, search_limit, prospect_limit) values
  ('gratuito', 'Gratuito', 0, 5, 20),
  ('pro', 'Pro', 4990, 50, 300),
  ('premium', 'Premium', 14900, 200, 2000)
on conflict (id) do nothing;

create table if not exists public.radar_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id text not null references public.radar_plans (id),
  status text not null default 'pendente' check (status in ('pendente', 'ativa', 'cancelada')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Varreduras do radar
create table if not exists public.radar_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  business_id uuid references public.radar_businesses (id) on delete set null,
  query text not null,
  summary text,
  created_at timestamptz not null default now()
);

-- Oportunidades encontradas (compradores potenciais)
create table if not exists public.radar_prospects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  business_id uuid references public.radar_businesses (id) on delete set null,
  search_id uuid references public.radar_searches (id) on delete set null,
  name text not null,
  segment text,
  city text,
  channel text check (channel in ('whatsapp', 'instagram', 'email', 'plataforma', 'presencial', 'outro')),
  contact text,
  source_label text,
  source_url text,
  score integer not null default 0 check (score between 0 and 100),
  signals text,
  status text not null default 'novo'
    check (status in ('novo', 'aguardando_ok', 'aprovado', 'abordado', 'respondeu', 'negociando', 'fechado', 'perdido')),
  message text,
  value_cents integer not null default 0 check (value_cents >= 0),
  next_step text,
  next_date date,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Conversas do CRM (registro manual/aprovado — sem disparo automático)
create table if not exists public.radar_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  prospect_id uuid not null references public.radar_prospects (id) on delete cascade,
  direction text not null check (direction in ('enviada', 'recebida', 'nota')),
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists radar_prospects_user_idx on public.radar_prospects (user_id, status);
create index if not exists radar_conversations_prospect_idx on public.radar_conversations (prospect_id, created_at);
create index if not exists radar_businesses_user_idx on public.radar_businesses (user_id);
create index if not exists radar_searches_user_idx on public.radar_searches (user_id, created_at desc);

-- RLS
alter table public.radar_profiles enable row level security;
alter table public.radar_admin_roles enable row level security;
alter table public.radar_businesses enable row level security;
alter table public.radar_products enable row level security;
alter table public.radar_plans enable row level security;
alter table public.radar_subscriptions enable row level security;
alter table public.radar_searches enable row level security;
alter table public.radar_prospects enable row level security;
alter table public.radar_conversations enable row level security;

create or replace function public.radar_is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.radar_admin_roles where user_id = auth.uid()) $$;

-- Perfis: dono lê/edita o próprio; admin lê todos
drop policy if exists "radar_profiles_select_own" on public.radar_profiles;
create policy "radar_profiles_select_own" on public.radar_profiles for select using (id = auth.uid() or public.radar_is_admin());
drop policy if exists "radar_profiles_insert_own" on public.radar_profiles;
create policy "radar_profiles_insert_own" on public.radar_profiles for insert with check (id = auth.uid());
drop policy if exists "radar_profiles_update_own" on public.radar_profiles;
create policy "radar_profiles_update_own" on public.radar_profiles for update using (id = auth.uid());

-- Admin roles: só admin enxerga (escrita via SQL Editor/service role)
drop policy if exists "radar_admin_roles_select_admin" on public.radar_admin_roles;
create policy "radar_admin_roles_select_admin" on public.radar_admin_roles for select using (public.radar_is_admin());

-- Tabelas do usuário: CRUD apenas do dono
drop policy if exists "radar_businesses_own" on public.radar_businesses;
create policy "radar_businesses_own" on public.radar_businesses for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "radar_products_own" on public.radar_products;
create policy "radar_products_own" on public.radar_products for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "radar_searches_own" on public.radar_searches;
create policy "radar_searches_own" on public.radar_searches for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "radar_prospects_own" on public.radar_prospects;
create policy "radar_prospects_own" on public.radar_prospects for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "radar_conversations_own" on public.radar_conversations;
create policy "radar_conversations_own" on public.radar_conversations for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "radar_subscriptions_own" on public.radar_subscriptions;
create policy "radar_subscriptions_own" on public.radar_subscriptions for select using (user_id = auth.uid() or public.radar_is_admin());

-- Planos: leitura pública (página de planos)
drop policy if exists "radar_plans_select_public" on public.radar_plans;
create policy "radar_plans_select_public" on public.radar_plans for select using (true);
