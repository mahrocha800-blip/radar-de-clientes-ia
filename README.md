# RADAR DE CLIENTES IA

Central de inteligência comercial para profissionais, MEIs e empresas
encontrarem compradores potenciais para seus produtos e serviços.

## Estado atual (Fase 2 — fundação pública)

- Interface navegável completa (Next.js + TypeScript + Tailwind), pt-BR,
  responsiva, identidade azul-marinho/neon.
- Estrutura preparada para Supabase (Auth + banco com RLS) e hospedagem Vercel.
- Dados exibidos nas telas internas são de **demonstração**, sempre com selo
  DEMONSTRAÇÃO. Nenhum comprador fictício é apresentado como real.
- Nenhuma mensagem é disparada automaticamente: abordagens só saem com
  aprovação do usuário.
- Pagamentos reais ainda não estão ativos.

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
