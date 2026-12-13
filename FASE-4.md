# RADAR DE CLIENTES IA — Fase 4 (pagamentos Kiwify)

Data: 2026-12-12 (noite), por ordem da Mah.

Site: https://radar-de-clientes-ia.vercel.app
Produto Kiwify: "Radar de Clientes — Prospecção de Compradores",
assinatura R$ 149/mês, checkout https://pay.kiwify.com.br/aHzAU02
(= plano Premium do app; Gratuito R$ 0 / Pro R$ 49,90 / Premium R$ 149).

## O que foi implementado

1. **Webhook** `POST /api/webhooks/kiwify`
   (URL pública: https://radar-de-clientes-ia.vercel.app/api/webhooks/kiwify)
   - Valida a assinatura oficial da Kiwify: HMAC-SHA1 do corpo cru com o
     token do webhook, comparado em tempo constante. Token só na variável
     `KIWIFY_WEBHOOK_TOKEN` da Vercel (sensitive, já configurada) — nunca
     no frontend nem no repositório.
   - Aplica o evento via RPC `radar_apply_payment_event` (SECURITY
     DEFINER estreita, token conferido de novo pelo SHA-256 no banco).
     Nenhuma service_role é usada ou exposta.
   - **Idempotente**: `order_id + evento` único em `radar_payment_events`;
     reenvio/replay não duplica ativação.
2. **Pagamento aprovado libera o Premium automaticamente**
   (`order_approved` / `subscription_renewed`): grava direito por e-mail
   em `radar_plan_entitlements`, ativa `radar_subscriptions`
   (status ativa, origem kiwify) e `radar_profiles.plan = premium`.
   Os limites de pesquisa/oportunidades já eram aplicados no servidor a
   partir do plano do perfil — o plano vindo do pagamento é o que vale.
3. **Compra antes do cadastro**: o direito fica guardado pelo e-mail;
   ao se cadastrar/entrar com o mesmo e-mail, `radar_claim_entitlement()`
   ativa o plano (chamado em `ensureProfile`).
4. **Cancelamento suspende os benefícios**
   (`subscription_canceled`, `order_refunded`, `chargeback`,
   `subscription_trial_canceled`): assinatura kiwify cancelada e perfil
   volta ao gratuito — sem apagar dados e sem derrubar ativação manual
   da administradora. `subscription_late` (cobrança em atraso) só é
   registrado; o acesso segue até o fim do período pago.
5. **Painel admin — Vendas (Kiwify)**: assinantes pagantes ativos,
   receita do mês a partir dos eventos registrados (aprovados/renovados
   menos reembolsos/chargebacks), cancelamentos e últimos eventos.
   Sem eventos = zero, nada inventado.
6. **Página de planos**: botão "Assinar Premium na Kiwify" para o
   checkout aHzAU02, com aviso para pagar com o mesmo e-mail da conta.
   Pro continua registro de interesse/ativação manual até existir
   produto Kiwify dele.

## Teste realizado (sem compra real, sem cartão)

- Vetor oficial da documentação Kiwify confere (HMAC-SHA1).
- Servidor local com o token real: payloads simulados de aprovado,
  aprovado repetido e cancelado com assinatura válida passaram da
  validação e chegaram ao banco (resposta 500 `falha_ao_aplicar` porque
  a migration ainda não foi aplicada — a Kiwify reenvia nesses casos);
  assinatura errada e ausência de assinatura → 401.
- **Nenhuma compra de teste com cartão real foi feita** (ordem da Mah).

## Pendente para valer de verdade (2 passos)

1. **Aplicar a migration** `supabase/APLICAR-FASE4-NO-SQL-EDITOR.sql`
   no SQL Editor do Supabase (inclui a Fase 3, que ainda não tinha sido
   aplicada: limite gratuito 3 no banco, interesse/ativação de plano e
   Mah como admin). Idempotente, só tabelas/funções `radar_*`.
2. **Cadastrar o webhook na Kiwify** (Apps > Webhooks > Criar webhook):
   - URL: `https://radar-de-clientes-ia.vercel.app/api/webhooks/kiwify`
   - Produto: Radar de Clientes — Prospecção de Compradores
   - Gatilhos: compra aprovada, compra reembolsada, chargeback,
     subscription_renewed, subscription_late, subscription_canceled
   - Token: o mesmo valor de `KIWIFY_WEBHOOK_TOKEN` na Vercel
     (documentado fora do repositório).
   - Depois, usar **Testar Webhook** no painel (dados fictícios) para
     confirmar o recebimento — sem compra real.

Enquanto esses dois passos não forem feitos, pagamento aprovado ainda
não libera o plano automaticamente; o restante do app segue funcionando.
