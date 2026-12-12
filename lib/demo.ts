// Dados de DEMONSTRAÇÃO — fictícios, apenas para mostrar a interface.
// Nunca apresentar como compradores reais. Substituídos por dados reais
// quando o Supabase e a pesquisa estiverem conectados (próxima etapa).

export type ProspectDemo = {
  nome: string;
  segmento: string;
  cidade: string;
  canal: string;
  fonte: string;
  score: number;
  motivo: string;
  status: string;
  valor: number;
};

export const prospectsDemo: ProspectDemo[] = [
  { nome: "Pizzaria Exemplo", segmento: "Alimentação", cidade: "Macaúbas-BA", canal: "Instagram comercial", fonte: "Perfil público (demonstração)", score: 88, motivo: "Vende só pelo Instagram, sem site próprio", status: "Qualificado", valor: 250 },
  { nome: "Loja Exemplo Variedades", segmento: "Varejo", cidade: "Paramirim-BA", canal: "WhatsApp comercial", fonte: "Página pública (demonstração)", score: 76, motivo: "Catálogo desorganizado, pedidos manuais", status: "Novo", valor: 250 },
  { nome: "Barbearia Exemplo", segmento: "Beleza", cidade: "Macaúbas-BA", canal: "Instagram comercial", fonte: "Perfil público (demonstração)", score: 71, motivo: "Agendamento só por mensagem", status: "Contatado", valor: 250 },
  { nome: "Confeitaria Exemplo", segmento: "Alimentação", cidade: "Salvador-BA", canal: "WhatsApp comercial", fonte: "Página do negócio (demonstração)", score: 64, motivo: "Encomendas 100% online, sem loja física", status: "Novo", valor: 149 },
];

export const planos = [
  { nome: "Gratuito", preco: 0, itens: ["1 negócio cadastrado", "Varreduras limitadas por mês", "Qualificação 0–100", "Mensagens com aprovação"] },
  { nome: "Pro", preco: 49.9, itens: ["Varreduras ampliadas", "CRM completo", "Relatórios de prospecção", "Gerador de mensagens com IA"] },
  { nome: "Premium", preco: 149, itens: ["Tudo do Pro", "Múltiplos negócios", "Prioridade nas varreduras", "Suporte prioritário"] },
];

export const modulos = [
  { href: "/painel", titulo: "Painel", desc: "Indicadores comerciais em tempo real" },
  { href: "/negocio", titulo: "Meu negócio", desc: "Produtos, serviços, preços e público-alvo" },
  { href: "/radar", titulo: "Radar de Clientes", desc: "Pesquisas comerciais em fontes públicas" },
  { href: "/qualificacao", titulo: "Qualificação", desc: "Oportunidades pontuadas de 0 a 100" },
  { href: "/contatos", titulo: "Contatos", desc: "Canais comerciais com fonte verificável" },
  { href: "/mensagens", titulo: "Mensagens", desc: "Abordagens personalizadas com IA" },
  { href: "/crm", titulo: "CRM", desc: "Oportunidades, conversas e vendas" },
  { href: "/relatorios", titulo: "Relatórios", desc: "Resultados da prospecção" },
  { href: "/planos", titulo: "Planos", desc: "Assinaturas e limites" },
  { href: "/admin", titulo: "Administração", desc: "Painel exclusivo do administrador" },
];
