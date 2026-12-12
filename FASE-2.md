# RADAR DE CLIENTES IA — Fase 2 (fundação pública)

Data: 2026-12-12 (atualizado na noite do mesmo dia)

## O que foi construído

App Next.js 16 + TypeScript + Tailwind 4 em `~/workspace/radar-de-clientes-ia/`,
responsivo, pt-BR, identidade azul-marinho muito escuro com azul elétrico e ciano.

Páginas navegáveis: `/` (apresentação + Começar), `/login`, `/cadastro`,
`/painel`, `/negocio`, `/radar`, `/qualificacao`, `/contatos`, `/mensagens`,
`/crm`, `/relatorios`, `/planos`, `/admin` e `/auth/confirm`.

URL pública: https://radar-de-clientes-ia.vercel.app
(também https://radar-de-clientes-ia-rai-c8f0.vercel.app)

## Estado real (2026-12-12 à noite)

- **Vercel:** projeto `radar-de-clientes-ia`
  (prj_YhWnMng8iTIeKPDWsldx3VWfADmq, team rai-c8f0). Variáveis
  `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` configuradas
  em Production, Preview e Development. Redeploy de produção
  `dpl_W46UQowY4TVafgssqL5FmJuvs96F` READY, site verificado respondendo.
- **GitHub:** repositório público `mahrocha800-blip/radar-de-clientes-ia`
  criado e código subido na branch `main`
  (commit d77ce83ce037933c30a2a6c4956476c585a6607b, 35 arquivos, sem
  segredos e sem `.env.local`; `app/favicon.ico` ficou fora do snapshot
  por ser binário). Registro de sincronização em
  `~/workspace/radar-de-clientes-ia.muse-github-snapshot-sync.json`.
- **Supabase:** o plano Free bloqueou projeto novo (limite de 2 ativos:
  licita-facil-ia e konekta). Decisão da Mah: usar o projeto existente
  `licita-facil-ia` (ref ldgmirpnmsnezuepnibw) com tabelas separadas de
  prefixo `radar_` (radar_profiles, radar_admin_roles, radar_businesses,
  radar_products, radar_plans, radar_subscriptions, radar_searches,
  radar_prospects, radar_conversations), RLS por dono, sem tocar em
  nenhuma tabela do Licita/RH DIGITAL. Migration em
  `supabase/migrations/001_radar_mvp.sql` e cópia pronta para colar em
  `supabase/APLICAR-NO-SQL-EDITOR.sql` (idempotente).

## O que funciona de verdade

- Interface completa e navegável, com dados de demonstração sempre com selo
  DEMONSTRAÇÃO (nenhum comprador fictício como real).
- Gerador de mensagens por modelo personalizável, com revisão e aprovação
  antes de qualquer envio (nenhum disparo automático).
- Estrutura Supabase pronta: clientes browser/server (@supabase/ssr),
  proxy de sessão, telas de login/cadastro ligadas ao Supabase Auth,
  variáveis públicas configuradas na Vercel.
- Manifesto PWA básico (`public/manifest.webmanifest`).

## Atualização (noite de 2026-12-12)

- Migration 001 **aplicada** no SQL Editor: tabelas `radar_*` criadas com
  RLS, confirmadas no Table Editor.
- Deploy automático Vercel ↔ GitHub **ligado** (repositório conectado).
- Confirm email **desligado** por decisão da Mah (cadastro entra direto).
- A Fase 3 concluiu o app: salvamento real, pesquisa em fontes públicas,
  mensagens com aprovação, admin travado e planos com ativação manual.
  Ver `FASE-3.md`. Pagamentos automáticos seguem não ativos.

## Regras mantidas

Orçamento R$ 0 (planos gratuitos), nenhuma chave secreta no frontend nem
no repositório, nenhum projeto existente alterado.
