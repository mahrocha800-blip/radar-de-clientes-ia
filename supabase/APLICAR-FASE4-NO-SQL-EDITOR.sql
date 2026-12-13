-- APLICAR NO SQL EDITOR — RADAR FASE 4 (inclui a Fase 3, que ainda não foi aplicada)
-- Idempotente, só tabelas/funções radar_*. Cole tudo e clique Run.

-- RADAR DE CLIENTES IA — Fase 3 (2026-12-12)
-- Aplicar no SQL Editor do projeto Supabase compartilhado "licita-facil-ia".
-- Só mexe em tabelas radar_*. Idempotente: pode rodar de novo.
--
-- 1) Unifica o plano gratuito: 3 varreduras/mês e 20 oportunidades
--    (mesmo limite do app da Fase 1; antes o banco dizia 5).
update public.radar_plans
set search_limit = 3, prospect_limit = 20
where id = 'gratuito';

-- 2) Usuário pode registrar interesse em plano pago (status pendente).
--    Ativação continua manual pelo admin após pagamento confirmado.
drop policy if exists "radar_subscriptions_insert_own_pending" on public.radar_subscriptions;
create policy "radar_subscriptions_insert_own_pending"
  on public.radar_subscriptions for insert
  with check (user_id = auth.uid() and status = 'pendente');

-- 3) Admin pode ativar/cancelar assinaturas e ajustar o plano do perfil.
drop policy if exists "radar_subscriptions_update_admin" on public.radar_subscriptions;
create policy "radar_subscriptions_update_admin"
  on public.radar_subscriptions for update
  using (public.radar_is_admin())
  with check (public.radar_is_admin());

drop policy if exists "radar_profiles_update_admin" on public.radar_profiles;
create policy "radar_profiles_update_admin"
  on public.radar_profiles for update
  using (public.radar_is_admin())
  with check (public.radar_is_admin());

-- 4) Tornar a Mah administradora do RADAR (conta já existente no Auth
--    compartilhado). Sem efeito se ela ainda não tiver conta.
insert into public.radar_admin_roles (user_id, role)
select id, 'admin' from auth.users where email = 'mahrocha800@gmail.com'
on conflict (user_id) do nothing;

-- RADAR DE CLIENTES IA — Fase 4: pagamentos Kiwify (2026-12-12)
-- Aplicar no SQL Editor do projeto Supabase compartilhado "licita-facil-ia".
-- Só mexe em tabelas/funções radar_*. Idempotente: pode rodar de novo.
--
-- Fluxo: webhook da Kiwify -> /api/webhooks/kiwify (valida HMAC-SHA1 com
-- KIWIFY_WEBHOOK_TOKEN) -> RPC radar_apply_payment_event (token conferido
-- de novo aqui pelo hash) -> ativa/suspende plano Premium.
-- Nenhuma service_role é usada nem exposta.

create extension if not exists pgcrypto;

-- 1) Origem da assinatura (manual x kiwify), para o cancelamento da
--    Kiwify nunca derrubar uma ativação manual da administradora.
alter table public.radar_subscriptions
  add column if not exists source text not null default 'manual';

-- 2) Registro de todo evento de pagamento recebido (auditoria/vendas).
create table if not exists public.radar_payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'kiwify',
  event_type text not null,
  order_id text,
  subscription_id text,
  customer_email text,
  product_name text,
  amount_cents integer,
  order_status text,
  dedupe_key text not null unique,
  result text,
  payload jsonb,
  created_at timestamptz not null default now()
);
create index if not exists radar_payment_events_created_idx
  on public.radar_payment_events (created_at desc);
create index if not exists radar_payment_events_email_idx
  on public.radar_payment_events (lower(customer_email));

-- 3) Direito ao plano vinculado ao e-mail do comprador. Vale mesmo se a
--    pessoa ainda não tiver conta: ao se cadastrar com o mesmo e-mail,
--    radar_claim_entitlement() ativa o plano.
create table if not exists public.radar_plan_entitlements (
  email text primary key,
  plan_id text not null references public.radar_plans (id),
  status text not null default 'ativa' check (status in ('ativa', 'cancelada')),
  provider text not null default 'kiwify',
  subscription_id text,
  updated_at timestamptz not null default now()
);

-- 4) Hash do token do webhook (o token em si fica só na Vercel e no
--    painel da Kiwify; aqui guardamos apenas o SHA-256 dele).
create table if not exists public.radar_webhook_config (
  key text primary key,
  token_hash text not null
);
insert into public.radar_webhook_config (key, token_hash)
values ('kiwify', 'eb9ed8505f11a0e496540bdbd83d5abee5bbe5352e86741641a70ae0793d95ee')
on conflict (key) do update set token_hash = excluded.token_hash;

-- 5) RLS fechado: usuário comum não lê nem escreve; admin lê para o
--    painel de vendas. Escrita só pelas funções SECURITY DEFINER abaixo.
alter table public.radar_payment_events enable row level security;
alter table public.radar_plan_entitlements enable row level security;
alter table public.radar_webhook_config enable row level security;

drop policy if exists "radar_payment_events_select_admin" on public.radar_payment_events;
create policy "radar_payment_events_select_admin"
  on public.radar_payment_events for select using (public.radar_is_admin());

drop policy if exists "radar_plan_entitlements_select_admin" on public.radar_plan_entitlements;
create policy "radar_plan_entitlements_select_admin"
  on public.radar_plan_entitlements for select using (public.radar_is_admin());
-- radar_webhook_config: nenhuma policy = ninguém lê via API.

-- 6) Aplica um evento de pagamento já validado pela assinatura HMAC.
--    Idempotente por dedupe_key (order_id+evento, ou subscription_id+evento).
create or replace function public.radar_apply_payment_event(
  p_token text,
  p_event_type text,
  p_order_id text,
  p_subscription_id text,
  p_email text,
  p_product_name text,
  p_amount_cents integer,
  p_order_status text,
  p_payload jsonb
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_hash text;
  v_email text := lower(trim(coalesce(p_email, '')));
  v_dedupe text := coalesce(nullif(p_order_id, ''), nullif(p_subscription_id, ''), 'sem-id')
                   || ':' || coalesce(p_event_type, 'desconhecido');
  v_inserted uuid;
  v_user_id uuid;
  v_result text;
begin
  select token_hash into v_hash from public.radar_webhook_config where key = 'kiwify';
  if v_hash is null or encode(digest(coalesce(p_token, ''), 'sha256'), 'hex') <> v_hash then
    return jsonb_build_object('ok', false, 'error', 'token_invalido');
  end if;

  insert into public.radar_payment_events
    (provider, event_type, order_id, subscription_id, customer_email,
     product_name, amount_cents, order_status, dedupe_key, payload)
  values
    ('kiwify', p_event_type, p_order_id, p_subscription_id, nullif(v_email, ''),
     p_product_name, p_amount_cents, p_order_status, v_dedupe, p_payload)
  on conflict (dedupe_key) do nothing
  returning id into v_inserted;

  if v_inserted is null then
    return jsonb_build_object('ok', true, 'duplicate', true);
  end if;

  -- Só o produto do RADAR mexe em plano; outros produtos da Mah são
  -- apenas registrados.
  if p_product_name is not null and p_product_name not ilike '%radar de clientes%' then
    v_result := 'ignorado_outro_produto';
    update public.radar_payment_events set result = v_result where id = v_inserted;
    return jsonb_build_object('ok', true, 'result', v_result);
  end if;

  if v_email = '' then
    v_result := 'sem_email';
    update public.radar_payment_events set result = v_result where id = v_inserted;
    return jsonb_build_object('ok', true, 'result', v_result);
  end if;

  select id into v_user_id from auth.users where lower(email) = v_email limit 1;

  if p_event_type in ('order_approved', 'subscription_renewed') then
    insert into public.radar_plan_entitlements (email, plan_id, status, provider, subscription_id, updated_at)
    values (v_email, 'premium', 'ativa', 'kiwify', p_subscription_id, now())
    on conflict (email) do update
      set plan_id = 'premium', status = 'ativa', provider = 'kiwify',
          subscription_id = coalesce(excluded.subscription_id, public.radar_plan_entitlements.subscription_id),
          updated_at = now();
    if v_user_id is not null then
      insert into public.radar_profiles (id, display_name, plan)
      values (v_user_id, split_part(v_email, '@', 1), 'premium')
      on conflict (id) do update set plan = 'premium', updated_at = now();
      update public.radar_subscriptions
        set status = 'cancelada', updated_at = now()
        where user_id = v_user_id and source = 'kiwify' and status = 'ativa';
      insert into public.radar_subscriptions (user_id, plan_id, status, source)
      values (v_user_id, 'premium', 'ativa', 'kiwify');
      v_result := 'premium_ativado';
    else
      v_result := 'premium_guardado_para_cadastro';
    end if;

  elsif p_event_type in ('subscription_canceled', 'order_refunded', 'chargeback', 'subscription_trial_canceled') then
    insert into public.radar_plan_entitlements (email, plan_id, status, provider, subscription_id, updated_at)
    values (v_email, 'premium', 'cancelada', 'kiwify', p_subscription_id, now())
    on conflict (email) do update
      set status = 'cancelada', updated_at = now();
    if v_user_id is not null then
      update public.radar_subscriptions
        set status = 'cancelada', updated_at = now()
        where user_id = v_user_id and source = 'kiwify' and status = 'ativa';
      -- Volta ao gratuito só se não houver outra assinatura ativa
      -- (ex.: ativação manual da administradora).
      if not exists (
        select 1 from public.radar_subscriptions
        where user_id = v_user_id and status = 'ativa'
      ) then
        update public.radar_profiles
          set plan = 'gratuito', updated_at = now()
          where id = v_user_id;
      end if;
      v_result := 'beneficios_suspensos';
    else
      v_result := 'cancelamento_registrado_sem_conta';
    end if;

  else
    -- pix_created, billet_created, order_rejected, subscription_late etc.:
    -- registrados para o painel; não liberam nem suspendem benefício.
    -- (subscription_late = cobrança em atraso; o acesso segue até o fim
    -- do período pago e o cancelamento, se vier, suspende.)
    v_result := 'registrado_sem_efeito';
  end if;

  update public.radar_payment_events set result = v_result where id = v_inserted;
  return jsonb_build_object('ok', true, 'result', v_result);
end;
$$;

revoke all on function public.radar_apply_payment_event(text,text,text,text,text,text,integer,text,jsonb) from public;
grant execute on function public.radar_apply_payment_event(text,text,text,text,text,text,integer,text,jsonb) to anon, authenticated;

-- 7) Ao entrar no app, o usuário reivindica o direito comprado com o
--    mesmo e-mail (compra feita antes do cadastro).
create or replace function public.radar_claim_entitlement()
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text;
  v_ent public.radar_plan_entitlements%rowtype;
begin
  if v_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'sem_sessao');
  end if;
  select lower(email) into v_email from auth.users where id = v_user_id;
  if v_email is null then
    return jsonb_build_object('ok', false, 'error', 'sem_email');
  end if;
  select * into v_ent from public.radar_plan_entitlements where email = v_email;
  if not found then
    return jsonb_build_object('ok', true, 'result', 'sem_direito');
  end if;

  if v_ent.status = 'ativa' then
    insert into public.radar_profiles (id, display_name, plan)
    values (v_user_id, split_part(v_email, '@', 1), v_ent.plan_id)
    on conflict (id) do update set plan = v_ent.plan_id, updated_at = now();
    if not exists (
      select 1 from public.radar_subscriptions
      where user_id = v_user_id and source = 'kiwify' and status = 'ativa'
    ) then
      insert into public.radar_subscriptions (user_id, plan_id, status, source)
      values (v_user_id, v_ent.plan_id, 'ativa', 'kiwify');
    end if;
    return jsonb_build_object('ok', true, 'result', 'plano_ativado', 'plan', v_ent.plan_id);
  else
    update public.radar_subscriptions
      set status = 'cancelada', updated_at = now()
      where user_id = v_user_id and source = 'kiwify' and status = 'ativa';
    if not exists (
      select 1 from public.radar_subscriptions
      where user_id = v_user_id and status = 'ativa'
    ) then
      update public.radar_profiles
        set plan = 'gratuito', updated_at = now()
        where id = v_user_id and plan <> 'gratuito';
    end if;
    return jsonb_build_object('ok', true, 'result', 'plano_suspenso');
  end if;
end;
$$;

revoke all on function public.radar_claim_entitlement() from public;
grant execute on function public.radar_claim_entitlement() to authenticated;
