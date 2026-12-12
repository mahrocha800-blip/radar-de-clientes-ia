# RADAR DE CLIENTES IA

Central de inteligência comercial para profissionais, MEIs e empresas
encontrarem compradores potenciais para seus produtos e serviços.

## Estado atual (Fase 3 — app funcional)

- Site público: https://radar-de-clientes-ia.vercel.app (deploy automático
  a partir deste repositório).
- Login/cadastro reais (Supabase Auth compartilhado) e salvamento de
  verdade nas tabelas `radar_*` com RLS por usuário: negócio, produtos,
  oportunidades, conversas do CRM.
- Radar com pesquisa real em fontes públicas, qualificação 0–100 com
  motivo, contato só quando consta na fonte, limites de plano conferidos
  no servidor (gratuito: 3 varreduras/mês, 20 oportunidades).
- Mensagens personalizadas com revisão e aprovação; registro no CRM como
  enviada só após confirmação do usuário. Nenhum disparo automático.
- Admin travado por `radar_admin_roles`; planos com preços/limites reais
  e ativação manual após pagamento confirmado fora do app. Cobrança
  automática ainda não ativa (aguarda auditoria final e autorização).
- Detalhes e pendências honestas em `FASE-3.md`.

## Rodando localmente

```bash
npm install
cp .env.example .env.local   # preencha com os valores do seu projeto Supabase
npm run dev
```

## Variáveis de ambiente

Veja `.env.example`. Apenas a chave pública `anon` vai para o navegador;
a chave `service_role` nunca deve ser exposta no frontend.

## Banco de dados

Schema inicial em `supabase/migrations/001_radar_mvp.sql`
(usuários, negócios, produtos, prospects, conversas, planos — com RLS).
