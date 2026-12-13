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

## Estado em 2026-12-12 (noite)

1. **Migration aplicada** no SQL Editor do Supabase em 2026-12-12
   (inclui a Fase 3: limite gratuito 3 no banco, interesse/ativação de
   plano e Mah como admin).
2. **Webhook cadastrado na Kiwify** para o produto Radar de Clientes,
   URL `https://radar-de-clientes-ia.vercel.app/api/webhooks/kiwify`.
   A Kiwify gera o token automaticamente (campo somente leitura), então
   a variável `KIWIFY_WEBHOOK_TOKEN` na Vercel (sensitive, production/
   preview/development) foi atualizada para o token da plataforma e o
   site foi redeployado em produção.
3. **Teste simulado sem compra real** após o redeploy: site 200;
   webhook sem assinatura e com assinatura inválida → 401
   `assinatura_invalida`; assinatura HMAC-SHA1 válida com o novo token
   passou da validação da rota, mas a RPC retornou 500
   `falha_ao_aplicar` — log de produção: `function digest(text,
   unknown) does not exist` (pgcrypto fica no schema `extensions` e a
   função tinha `search_path = public`). Nenhum evento de teste foi
   gravado.
4. **Pendente — aplicar** `supabase/CORRECAO-TOKEN-KIWIFY.sql` no SQL
   Editor: sincroniza o hash SHA-256 do novo token em
   `radar_webhook_config` e corrige o `search_path` da função para
   `public, extensions`. As migrations no repositório já foram
   atualizadas com o novo hash e o novo `search_path`.
5. Depois da correção, repetir o teste simulado e usar **Testar
   Webhook** no painel da Kiwify (dados fictícios) — sem compra real
   com cartão (ordem da Mah).

Enquanto a correção SQL não for aplicada, pagamento aprovado ainda
não libera o plano automaticamente; o restante do app segue funcionando.

## Correção crítica pós-auditoria completa (2026-12-12/13)

Auditoria ao vivo confirmou furos diretos no banco: usuário gratuito
se colocava no Premium alterando `radar_profiles.plan` pela API (e
conta nova nascia premium), inseria 21 oportunidades no gratuito,
apagava `radar_searches` para zerar a contagem do mês e inseria
conversa em prospect de outro usuário. Correção pronta em
`supabase/migrations/004_radar_correcao_auditoria.sql` (cópia para
colar: `supabase/APLICAR-CORRECAO-AUDITORIA-NO-SQL-EDITOR.sql`):

- guard de plano no banco: dono não define/altera `plan`; plano pago
  só com assinatura ativa ou entitlement ativo (webhook/claim/admin
  continuam ativando/suspendendo); quem estava premium sem assinatura
  (contas de teste da auditoria) volta ao gratuito, admin de fora;
- teto de oportunidades por plano e teto de varreduras/mês em
  triggers; `radar_searches` sem update/delete para o dono e
  `created_at` sempre agora;
- conversa só em prospect do próprio usuário (policy + trigger);
- evento sem nome de produto não ativa mais plano (só produto Radar);
  receita/cancelamentos do admin contam só o produto Radar;
- pesquisa: categoria pedida primeiro (exata antes da próxima,
  rotulada), contato público conferido priorizado, score
  diferenciado com motivo específico e aviso explícito quando a
  fonte não tem contato;
- promessa de IA honesta na página inicial (IA generativa entra com
  a chave do servidor; hoje extração estruturada conferida na fonte)
  e suporte Premium definido: WhatsApp comercial da Mah, seg–sex em
  horário comercial, com prioridade.

**Pendente para fechar:** aplicar a migration 004 no SQL Editor e
retestar os bloqueios ao vivo. Sem isso, NÃO vender: os furos acima
continuam abertos no banco (reteste pré-correção em 2026-12-13
confirmou todos abertos; webhook aprovado/idempotente já funciona).

### Evidência de testes em 2026-12-13 (continuação da correção)

- Código da correção (pesquisa/admin/textos) já publicado: página
  inicial ao vivo exibe o aviso honesto de IA; build local aprovado.
- Webhook assinado completo (payloads simulados, sem compra real):
  `order_approved` antes do cadastro → `premium_guardado_para_cadastro`;
  repetido → `duplicate: true`; cadastro com o mesmo e-mail +
  `radar_claim_entitlement` → `plano_ativado`, perfil `premium`;
  `subscription_canceled` → `beneficios_suspensos`, perfil volta a
  `gratuito` e oportunidades do usuário preservadas; outro produto →
  `ignorado_outro_produto`, plano intacto.
- Migration 004 ainda NÃO aplicada nesta data (reteste confirmou
  autoativação Premium ainda retornando 200). Aplicar
  `APLICAR-CORRECAO-AUDITORIA-NO-SQL-EDITOR.sql` e retestar:
  autoativação falha, conta nasce premium falha, 21º prospect falha,
  apagar `radar_searches` falha, conversa em prospect alheio falha,
  evento sem nome de produto não ativa.
- Registros de teste que ficam (sem policy de delete): eventos em
  `radar_payment_events` e entitlements cancelados dos e-mails
  `mahrocha800+radar-webhook-*@gmail.com`; contas Auth de teste
  `radar-correcao-*`/`radar-webhook-*` (dados próprios apagados).
