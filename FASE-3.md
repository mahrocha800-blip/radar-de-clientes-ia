# RADAR DE CLIENTES IA — Fase 3 (app funcional de verdade)

Data: 2026-12-12 (noite)

Site: https://radar-de-clientes-ia.vercel.app
Repo: https://github.com/mahrocha800-blip/radar-de-clientes-ia (deploy automático)
Banco: Supabase compartilhado `licita-facil-ia` (ref ldgmirpnmsnezuepnibw),
tabelas `radar_*` com RLS por dono. Confirm email desligado (decisão da Mah).

## O que passou a funcionar de verdade

1. **Salvar de verdade**: negócio, produtos/serviços, oportunidades e
   conversas do CRM gravam e leem das tabelas `radar_businesses`,
   `radar_products`, `radar_prospects`, `radar_conversations`, isolados
   por usuário (RLS). Painel, qualificação, contatos, relatórios e CRM
   usam só dados reais — a demonstração da Fase 2 foi removida das telas
   e das métricas.
2. **Pesquisa real**: `POST /api/radar` busca em fontes públicas
   (motores gratuitos Brave/Bing/DuckDuckGo Lite em cadeia + OpenStreetMap
   por categoria/cidade, server-side, 3 consultas por varredura),
   extrai empresas com nome/canal/contato/fonte verificável, qualifica
   0–100 com motivo, só aceita telefone/avaliação que constem no texto
   da fonte, deduplica por nome e telefone (na varredura e contra o já
   salvo) e salva em `radar_prospects` + `radar_searches`.
   Limites conferidos no servidor: gratuito **3 varreduras/mês e 20
   oportunidades** (unificado com a Fase 1; código aplica mesmo antes da
   migration 002 corrigir a linha do banco).
3. **Mensagens**: gerador por oportunidade com os dados reais do negócio
   e do produto; revisão/edição, copiar, e registro no CRM como
   "enviada" **só após o usuário confirmar que enviou**. Nenhum disparo
   automático.
4. **Admin travado**: `/admin` exige `radar_admin_roles` (RPC
   `radar_is_admin`); quem não é admin vê só "acesso restrito". Admin vê
   usuários/planos reais, interesses pendentes e ativa plano pago
   manualmente após pagamento confirmado fora do app.
5. **Planos**: preços/limites lidos de `radar_plans`; registro de
   interesse em plano pago (status pendente). **Cobrança automática não
   ativa** — etapa seguinte, após auditoria final e autorização da Mah.
6. Correções da auditoria: texto de login/cadastro atualizado, ícones
   PWA PNG 192/512, cabeçalho com sessão (Painel/Sair), FASE-2.md
   corrigido.

## IA (Gemini/Groq) — estado honesto

As chaves dos outros projetos estão na Vercel como variáveis
**sensitive** (só escrita): não dá para lê-las nem copiá-las pela
ferramenta. Por isso, neste projeto a extração/qualificação e as
mensagens rodam com **busca pública + extração estruturada conferida na
fonte** (funcionando, testado). O código já suporta IA: basta adicionar
`GEMINI_API_KEY` ou `GROQ_API_KEY` (sem `NEXT_PUBLIC_`) nas variáveis do
projeto `radar-de-clientes-ia` na Vercel e redeployar — a IA passa a
extrair/qualificar e gerar mensagens, sempre com conferência contra a
fonte. Nenhuma chave fica no frontend nem no repositório.

## Pendente: aplicar a migration 002 no SQL Editor

Arquivo: `supabase/APLICAR-FASE3-NO-SQL-EDITOR.sql` (idempotente, só
tabelas `radar_*`). Ela:
- corrige o limite do gratuito no banco (5 → 3 varreduras/mês);
- permite o usuário registrar interesse em plano pago (hoje o RLS
  bloqueia — testado, retorna 403; a tela avisa honestamente);
- permite o admin ativar assinatura e ajustar o plano do perfil;
- **torna a Mah administradora** (`mahrocha800@gmail.com`, conta já
  existente no Auth compartilhado) inserindo em `radar_admin_roles`.

Sem a migration, o resto do app já funciona; só interesse/ativação de
plano pago e o acesso admin da Mah dependem dela.

## Teste realizado (2026-12-12)

Conta de teste `mahrocha800+radar-teste@gmail.com` (subendereço do
e-mail da Mah; dados de teste apagados depois):
- cadastro com sessão imediata (confirm email desligado) ✓
- perfil, negócio e produto salvos via RLS ✓
- varredura real "pizzarias em Macaúbas-BA" local: 19 oportunidades
  reais salvas com fonte (ex.: Sabores Pizzaria e Esfiharia 70/100 com
  telefone público; @pizzariamacaubas 68/100) ✓
- varredura real **no site publicado**: 10 empresas reais de Macaúbas
  salvas via OpenStreetMap (Sambambar, Camell's Pizzaria, Bigos Lanches
  etc., 64/100, fonte openstreetmap.org), uso 1/3 varreduras ✓
- observação honesta: os motores de busca gratuitos às vezes limitam o
  IP compartilhado da Vercel após muitas consultas seguidas; a fonte
  OpenStreetMap (espelhos em cadeia) mantém a varredura funcionando, e
  o rendimento por varredura pode variar conforme as fontes respondem
- anônimo não enxerga prospects (RLS retorna []) ✓
- `radar_is_admin` = false para usuário comum ✓
- interesse em plano pago bloqueado pelo RLS até a migration 002 ✓
  (comportamento esperado e declarado na tela)
- build local aprovado; rotas internas redirecionam para /login sem
  sessão ✓

## Como a Mah testa

1. Aplicar a migration 002 no SQL Editor (passo acima) — vira admin.
2. Abrir https://radar-de-clientes-ia.vercel.app e **entrar** com
   `mahrocha800@gmail.com` e a senha que já usa (mesmo login do
   RH DIGITAL/Licita; não cadastrar de novo).
3. **Meu negócio**: salvar negócio + produto (ex.: site R$ 250).
4. **Radar de Clientes**: rodar "pizzarias em Macaúbas-BA sem site".
5. **Mensagens**: gerar, revisar, copiar, enviar pelo canal do cliente
   e só então "Já enviei — registrar no CRM".
6. **Administração**: conferir usuários/planos e ativar plano pago
   quando alguém pagar fora do app.

## Regras mantidas

Orçamento R$ 0; nenhum projeto existente alterado; nenhum dado fictício
como comprador real; nenhuma mensagem sem aprovação; nenhuma integração
simulada como funcionando; cobrança automática desligada.
