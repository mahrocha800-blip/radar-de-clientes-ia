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
