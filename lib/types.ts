// Tipos das tabelas radar_* (Supabase compartilhado, RLS por dono).

export type PlanId = "gratuito" | "pro" | "premium";

export type Profile = {
  id: string;
  display_name: string | null;
  plan: PlanId;
  created_at: string;
};

export type Plan = {
  id: PlanId;
  name: string;
  price_cents: number;
  search_limit: number;
  prospect_limit: number;
};

export type Business = {
  id: string;
  user_id: string;
  name: string;
  city: string | null;
  audience: string | null;
  created_at: string;
  updated_at: string;
};

export type Product = {
  id: string;
  business_id: string;
  user_id: string;
  name: string;
  description: string | null;
  price_cents: number;
  created_at: string;
};

export type ProspectStatus =
  | "novo" | "aguardando_ok" | "aprovado" | "abordado"
  | "respondeu" | "negociando" | "fechado" | "perdido";

export type Prospect = {
  id: string;
  user_id: string;
  business_id: string | null;
  search_id: string | null;
  name: string;
  segment: string | null;
  city: string | null;
  channel: string | null;
  contact: string | null;
  source_label: string | null;
  source_url: string | null;
  score: number;
  signals: string | null;
  status: ProspectStatus;
  message: string | null;
  value_cents: number;
  next_step: string | null;
  next_date: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
};

export type Conversation = {
  id: string;
  user_id: string;
  prospect_id: string;
  direction: "enviada" | "recebida" | "nota";
  body: string;
  created_at: string;
};

export type SearchRow = {
  id: string;
  user_id: string;
  business_id: string | null;
  query: string;
  summary: string | null;
  created_at: string;
};

export type Subscription = {
  id: string;
  user_id: string;
  plan_id: PlanId;
  status: "pendente" | "ativa" | "cancelada";
  created_at: string;
};

export const STATUS_LABEL: Record<ProspectStatus, string> = {
  novo: "Novo",
  aguardando_ok: "Aguardando ok",
  aprovado: "Aprovado",
  abordado: "Abordado",
  respondeu: "Respondeu",
  negociando: "Negociando",
  fechado: "Fechado",
  perdido: "Perdido",
};

export const CHANNEL_LABEL: Record<string, string> = {
  whatsapp: "WhatsApp comercial",
  instagram: "Instagram comercial",
  email: "E-mail comercial",
  plataforma: "Plataforma",
  presencial: "Presencial",
  outro: "Outro canal público",
};

// Limites oficiais dos planos. O gratuito é unificado em 3 varreduras/mês
// e 20 oportunidades (mesmo limite do app da Fase 1), mesmo que a linha
// antiga de radar_plans ainda diga 5 — a migration 002 corrige no banco.
export function effectiveLimits(plan: Plan): { search: number; prospect: number } {
  if (plan.id === "gratuito") {
    return {
      search: Math.min(plan.search_limit || 3, 3),
      prospect: Math.min(plan.prospect_limit || 20, 20),
    };
  }
  return { search: plan.search_limit, prospect: plan.prospect_limit };
}

export function brl(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}
