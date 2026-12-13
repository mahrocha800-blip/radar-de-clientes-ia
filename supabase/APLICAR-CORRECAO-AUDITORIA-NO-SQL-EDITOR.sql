-- APLICAR NO SQL EDITOR do Supabase (projeto licita-facil-ia) — correção crítica pós-auditoria 2026-12-12.
-- Pré-requisito: migrations 001+002+003 já aplicadas. Idempotente.

-- RADAR DE CLIENTES IA — Correção crítica pós-auditoria (2026-12-12)
-- Aplicar no SQL Editor do projeto Supabase compartilhado "licita-facil-ia".
-- Só mexe em tabelas/funções radar_*. Idempotente: pode rodar de novo.
--
-- Fecha as falhas confirmadas ao vivo na auditoria completa:
-- 1) usuário gratuito alterava o próprio radar_profiles.plan para
--    'premium' direto pela API (e conta nova nascia premium);
-- 2) teto de oportunidades e contagem de varreduras furáveis direto no
--    banco (21 prospects no gratuito; apagar radar_searches zerava a
--    contagem do mês);
-- 3) conversa inserida apontando para prospect de outro usuário;
-- 4) evento de pagamento sem nome de produto ativava plano (só produto
--    Radar pode ativar/suspender; receita do admin corrigida no app).

-- ---------------------------------------------------------------------
-- 1) Plano do perfil: dono não define nem altera plan.
--    Só vale plano pago com assinatura ativa ou entitlement ativo do
--    mesmo e-mail (webhook/claim/admin). Funções SECURITY DEFINER e o
--    SQL Editor (auth.uid() nulo) continuam capazes de ativar/suspender.
-- ---------------------------------------------------------------------

create or replace function public.radar_plan_allowed(p_user_id uuid, p_plan text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select p_plan = 'gratuito'
    or exists (
      select 1 from public.radar_subscriptions s
      where s.user_id = p_user_id and s.plan_id = p_plan and s.status = 'ativa'
    )
    or exists (
      select 1
      from public.radar_plan_entitlements e
      join auth.users u on lower(u.email) = e.email
      where u.id = p_user_id and e.plan_id = p_plan and e.status = 'ativa'
    )
$$;
revoke all on function public.radar_plan_allowed(uuid, text) from public;
grant execute on function public.radar_plan_allowed(uuid, text) to authenticated;

create or replace function public.radar_guard_profile_plan()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  -- Webhook/claim (SECURITY DEFINER) marcam a transação; SQL Editor e
  -- service_role não têm auth.uid(). Escrita direta do dono pela API
  -- sempre tem auth.uid() e cai nas checagens abaixo.
  if coalesce(current_setting('radar.allow_plan_change', true), '') = '1'
     or auth.uid() is null
     or public.radar_is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.plan <> 'gratuito'
       and not public.radar_plan_allowed(new.id, new.plan) then
      raise exception 'plano_nao_autorizado: perfil novo nasce no plano gratuito'
        using errcode = '42501';
    end if;
  elsif tg_op = 'UPDATE' then
    if new.plan is distinct from old.plan
       and not public.radar_plan_allowed(new.id, new.plan) then
      raise exception 'plano_nao_autorizado: plano só muda com assinatura ativa'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists radar_guard_profile_plan on public.radar_profiles;
create trigger radar_guard_profile_plan
  before insert or update on public.radar_profiles
  for each row execute function public.radar_guard_profile_plan();

-- Policies do dono reforçadas (insert só gratuito; update só o próprio).
drop policy if exists "radar_profiles_insert_own" on public.radar_profiles;
create policy "radar_profiles_insert_own"
  on public.radar_profiles for insert
  with check (id = auth.uid() and plan = 'gratuito');

drop policy if exists "radar_profiles_update_own" on public.radar_profiles;
create policy "radar_profiles_update_own"
  on public.radar_profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

-- Limpeza: quem está em plano pago sem assinatura ativa/entitlement
-- (contas de teste da auditoria que se autoativaram) volta ao gratuito.
-- Administradores ficam de fora.
update public.radar_profiles p
set plan = 'gratuito', updated_at = now()
where p.plan <> 'gratuito'
  and not public.radar_plan_allowed(p.id, p.plan)
  and not exists (
    select 1 from public.radar_admin_roles a where a.user_id = p.id
  );

-- Interesse em plano pago: dono não forja origem 'kiwify'.
drop policy if exists "radar_subscriptions_insert_own_pending" on public.radar_subscriptions;
create policy "radar_subscriptions_insert_own_pending"
  on public.radar_subscriptions for insert
  with check (user_id = auth.uid() and status = 'pendente' and source = 'manual');

-- ---------------------------------------------------------------------
-- 2) Limites no banco: teto de oportunidades por plano e contagem de
--    varreduras do mês não apagável nem adulterável pelo usuário.
-- ---------------------------------------------------------------------

create or replace function public.radar_user_limits(p_user_id uuid)
returns table (search_limit integer, prospect_limit integer)
language sql stable security definer set search_path = public
as $$
  select
    case when coalesce(pr.plan, 'gratuito') = 'gratuito'
         then least(coalesce(pl.search_limit, 3), 3)
         else pl.search_limit end,
    case when coalesce(pr.plan, 'gratuito') = 'gratuito'
         then least(coalesce(pl.prospect_limit, 20), 20)
         else pl.prospect_limit end
  from (select 1) one
  left join public.radar_profiles pr on pr.id = p_user_id
  left join public.radar_plans pl
    on pl.id = coalesce(pr.plan, 'gratuito')
$$;
revoke all on function public.radar_user_limits(uuid) from public;
grant execute on function public.radar_user_limits(uuid) to authenticated;

-- Teto de oportunidades (não-demo) + negócio/varredura do próprio dono.
create or replace function public.radar_guard_prospect()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_limit integer;
  v_count integer;
begin
  if auth.uid() is not null and not public.radar_is_admin() then
    if new.business_id is not null and not exists (
      select 1 from public.radar_businesses b
      where b.id = new.business_id and b.user_id = new.user_id
    ) then
      raise exception 'negocio_de_outro_usuario' using errcode = '42501';
    end if;
    if new.search_id is not null and not exists (
      select 1 from public.radar_searches s
      where s.id = new.search_id and s.user_id = new.user_id
    ) then
      raise exception 'varredura_de_outro_usuario' using errcode = '42501';
    end if;
  end if;

  if new.is_demo then
    return new;
  end if;
  if tg_op = 'UPDATE' and not old.is_demo and old.user_id = new.user_id then
    return new; -- já contava; edição comum não fura o teto
  end if;

  select prospect_limit into v_limit
  from public.radar_user_limits(new.user_id);
  select count(*) into v_count
  from public.radar_prospects
  where user_id = new.user_id and not is_demo
    and (tg_op = 'INSERT' or id <> new.id);
  if v_limit is not null and v_count >= v_limit then
    raise exception 'limite_de_oportunidades_atingido: teto de % do plano', v_limit
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists radar_guard_prospect on public.radar_prospects;
create trigger radar_guard_prospect
  before insert or update on public.radar_prospects
  for each row execute function public.radar_guard_prospect();

-- Varreduras: dono só lê e insere (sem update/delete = contagem do mês
-- não pode ser zerada apagando linhas). Admin lê.
drop policy if exists "radar_searches_own" on public.radar_searches;
drop policy if exists "radar_searches_select_own" on public.radar_searches;
create policy "radar_searches_select_own"
  on public.radar_searches for select
  using (user_id = auth.uid() or public.radar_is_admin());
drop policy if exists "radar_searches_insert_own" on public.radar_searches;
create policy "radar_searches_insert_own"
  on public.radar_searches for insert
  with check (user_id = auth.uid());

-- Teto de varreduras/mês no banco + created_at sempre agora (usuário
-- não insere varredura "do mês passado" para furar a contagem).
create or replace function public.radar_guard_search()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_limit integer;
  v_count integer;
begin
  if auth.uid() is null or public.radar_is_admin() then
    return new;
  end if;
  new.created_at := now();
  if new.business_id is not null and not exists (
    select 1 from public.radar_businesses b
    where b.id = new.business_id and b.user_id = new.user_id
  ) then
    raise exception 'negocio_de_outro_usuario' using errcode = '42501';
  end if;
  select search_limit into v_limit
  from public.radar_user_limits(new.user_id);
  select count(*) into v_count
  from public.radar_searches
  where user_id = new.user_id
    and created_at >= date_trunc('month', now());
  if v_limit is not null and v_count >= v_limit then
    raise exception 'limite_de_varreduras_atingido: teto de %/mês do plano', v_limit
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists radar_guard_search on public.radar_searches;
create trigger radar_guard_search
  before insert on public.radar_searches
  for each row execute function public.radar_guard_search();

-- ---------------------------------------------------------------------
-- 3) Conversa só em prospect do próprio usuário (policy + trigger).
-- ---------------------------------------------------------------------

drop policy if exists "radar_conversations_own" on public.radar_conversations;
drop policy if exists "radar_conversations_select_own" on public.radar_conversations;
create policy "radar_conversations_select_own"
  on public.radar_conversations for select
  using (user_id = auth.uid());
drop policy if exists "radar_conversations_insert_own" on public.radar_conversations;
create policy "radar_conversations_insert_own"
  on public.radar_conversations for insert
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.radar_prospects p
      where p.id = prospect_id and p.user_id = auth.uid()
    )
  );
drop policy if exists "radar_conversations_update_own" on public.radar_conversations;
create policy "radar_conversations_update_own"
  on public.radar_conversations for update
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.radar_prospects p
      where p.id = prospect_id and p.user_id = auth.uid()
    )
  );
drop policy if exists "radar_conversations_delete_own" on public.radar_conversations;
create policy "radar_conversations_delete_own"
  on public.radar_conversations for delete
  using (user_id = auth.uid());

create or replace function public.radar_guard_conversation()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is not null and not exists (
    select 1 from public.radar_prospects p
    where p.id = new.prospect_id and p.user_id = new.user_id
  ) then
    raise exception 'prospect_de_outro_usuario' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists radar_guard_conversation on public.radar_conversations;
create trigger radar_guard_conversation
  before insert or update on public.radar_conversations
  for each row execute function public.radar_guard_conversation();

-- ---------------------------------------------------------------------
-- 4) Pagamento: só o produto Radar ativa/suspende. Evento sem nome de
--    produto NÃO ativa plano (antes, product_name nulo passava).
--    Funções recriadas iguais às da Fase 4, com essa correção e com a
--    marca de transação que libera o guard de plano do item 1.
-- ---------------------------------------------------------------------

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
language plpgsql security definer set search_path = public, extensions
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

  perform set_config('radar.allow_plan_change', '1', true);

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

  -- Só o produto do RADAR mexe em plano. Sem nome de produto ou outro
  -- produto da Mah: apenas registrado, nunca ativa nem suspende.
  if p_product_name is null or p_product_name not ilike '%radar de clientes%' then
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
    v_result := 'registrado_sem_efeito';
  end if;

  update public.radar_payment_events set result = v_result where id = v_inserted;
  return jsonb_build_object('ok', true, 'result', v_result);
end;
$$;

revoke all on function public.radar_apply_payment_event(text,text,text,text,text,text,integer,text,jsonb) from public;
grant execute on function public.radar_apply_payment_event(text,text,text,text,text,text,integer,text,jsonb) to anon, authenticated;

create or replace function public.radar_claim_entitlement()
returns jsonb
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text;
  v_ent public.radar_plan_entitlements%rowtype;
begin
  if v_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'sem_sessao');
  end if;
  perform set_config('radar.allow_plan_change', '1', true);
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
