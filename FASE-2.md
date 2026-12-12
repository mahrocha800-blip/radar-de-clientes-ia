# RADAR DE CLIENTES IA — Fase 2 (fundação pública)

Data: 2026-12-12

## O que foi construído

App Next.js 16 + TypeScript + Tailwind 4 em `~/workspace/radar-de-clientes-ia/`,
responsivo, pt-BR, identidade azul-marinho muito escuro com azul elétrico e ciano.

Páginas navegáveis: `/` (apresentação + Começar), `/login`, `/cadastro`,
`/painel`, `/negocio`, `/radar`, `/qualificacao`, `/contatos`, `/mensagens`,
`/crm`, `/relatorios`, `/planos`, `/admin` e `/auth/confirm`.

Build local aprovado (14 rotas). Deploy de produção na Vercel:
projeto `radar-de-clientes-ia` (prj_YhWnMng8iTIeKPDWsldx3VWfADmq),
URL pública https://radar-de-clientes-ia-rai-c8f0.vercel.app

## O que funciona de verdade

- Interface completa e navegável, com dados de demonstração sempre com selo
  DEMONSTRAÇÃO (nenhum comprador fictício como real).
- Gerador de mensagens por modelo personalizável, com revisão e aprovação
  antes de qualquer envio (nenhum disparo automático).
- Estrutura Supabase pronta: clientes browser/server (@supabase/ssr),
  proxy de sessão, telas de login/cadastro ligadas ao Supabase Auth assim que
  as variáveis forem configuradas, `.env.example` e migration SQL com RLS
  em `supabase/migrations/001_radar_mvp.sql`.
- Manifesto PWA básico (`public/manifest.webmanifest`).

## O que ainda é só estrutura (próxima etapa)

- Projeto Supabase `radar-de-clientes-ia` ainda NÃO criado (criação exige o
  navegador logado na conta dela; migration pronta para aplicar).
- Repositório GitHub `mahrocha800-blip/radar-de-clientes-ia` ainda NÃO criado:
  a API retornou 403 (mesmo bloqueio do KONEKTA; criação é pelo navegador).
  Por isso o deploy foi feito direto na Vercel, ainda sem deploy automático
  por push. Código completo está na pasta local, pronto para subir.
- Pesquisa real + IA no Radar: próxima etapa.
- Pagamentos: não ativos (só após auditoria e autorização).

## Regras mantidas

Orçamento R$ 0 (planos gratuitos), nenhuma chave secreta no frontend,
nenhum projeto existente alterado.
