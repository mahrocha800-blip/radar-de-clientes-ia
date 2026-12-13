import { createClient } from "@/lib/supabase/server";
import type {
  Business, Conversation, Plan, Product, Profile, Prospect, SearchRow, Subscription,
} from "@/lib/types";

// Camada de dados do servidor. Tudo passa pelo RLS: cada usuário só
// enxerga os próprios registros nas tabelas radar_*.

export async function getUser() {
  const supabase = await createClient();
  if (!supabase) return { supabase: null, user: null };
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}

// Garante a linha em radar_profiles do usuário logado (cria no 1º acesso).
// Antes, reivindica direito comprado na Kiwify com o mesmo e-mail
// (compra feita antes do cadastro ativa o plano; cancelamento suspende).
// Se a migration da Fase 4 ainda não foi aplicada, o RPC falha em
// silêncio e o perfil segue como está.
export async function ensureProfile(): Promise<Profile | null> {
  const { supabase, user } = await getUser();
  if (!supabase || !user) return null;
  await supabase.rpc("radar_claim_entitlement");
  const { data: existing } = await supabase
    .from("radar_profiles").select("*").eq("id", user.id).maybeSingle();
  if (existing) return existing as Profile;
  const display =
    (user.user_metadata?.display_name as string | undefined) ??
    user.email?.split("@")[0] ?? null;
  const { data, error } = await supabase
    .from("radar_profiles")
    .insert({ id: user.id, display_name: display, plan: "gratuito" })
    .select("*").single();
  if (error) return null;
  return data as Profile;
}

export async function getPlans(): Promise<Plan[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase.from("radar_plans").select("*");
  const order = { gratuito: 0, pro: 1, premium: 2 } as const;
  return ((data ?? []) as Plan[]).sort((a, b) => order[a.id] - order[b.id]);
}

export async function getBusiness(): Promise<Business | null> {
  const { supabase, user } = await getUser();
  if (!supabase || !user) return null;
  const { data } = await supabase
    .from("radar_businesses").select("*").eq("user_id", user.id)
    .order("created_at", { ascending: true }).limit(1).maybeSingle();
  return (data as Business) ?? null;
}

export async function getProducts(businessId?: string): Promise<Product[]> {
  const { supabase, user } = await getUser();
  if (!supabase || !user) return [];
  let q = supabase.from("radar_products").select("*").eq("user_id", user.id);
  if (businessId) q = q.eq("business_id", businessId);
  const { data } = await q.order("created_at", { ascending: true });
  return (data ?? []) as Product[];
}

export async function getProspects(): Promise<Prospect[]> {
  const { supabase, user } = await getUser();
  if (!supabase || !user) return [];
  const { data } = await supabase
    .from("radar_prospects").select("*").eq("user_id", user.id)
    .order("score", { ascending: false }).limit(500);
  return (data ?? []) as Prospect[];
}

export async function getSearches(): Promise<SearchRow[]> {
  const { supabase, user } = await getUser();
  if (!supabase || !user) return [];
  const { data } = await supabase
    .from("radar_searches").select("*").eq("user_id", user.id)
    .order("created_at", { ascending: false }).limit(50);
  return (data ?? []) as SearchRow[];
}

export async function getConversations(prospectId?: string): Promise<Conversation[]> {
  const { supabase, user } = await getUser();
  if (!supabase || !user) return [];
  let q = supabase.from("radar_conversations").select("*").eq("user_id", user.id);
  if (prospectId) q = q.eq("prospect_id", prospectId);
  const { data } = await q.order("created_at", { ascending: true }).limit(500);
  return (data ?? []) as Conversation[];
}

export async function getMySubscriptions(): Promise<Subscription[]> {
  const { supabase, user } = await getUser();
  if (!supabase || !user) return [];
  const { data } = await supabase
    .from("radar_subscriptions").select("*").eq("user_id", user.id)
    .order("created_at", { ascending: false });
  return (data ?? []) as Subscription[];
}

export async function isAdmin(): Promise<boolean> {
  const { supabase, user } = await getUser();
  if (!supabase || !user) return false;
  const { data } = await supabase.rpc("radar_is_admin");
  return data === true;
}

// Uso do mês para aplicar os limites do plano no servidor.
export async function getUsage(userId: string) {
  const supabase = await createClient();
  if (!supabase) return { searchesThisMonth: 0, prospectsTotal: 0 };
  const start = new Date();
  start.setDate(1);
  start.setHours(0, 0, 0, 0);
  const [{ count: searches }, { count: prospects }] = await Promise.all([
    supabase.from("radar_searches").select("id", { count: "exact", head: true })
      .eq("user_id", userId).gte("created_at", start.toISOString()),
    supabase.from("radar_prospects").select("id", { count: "exact", head: true })
      .eq("user_id", userId).eq("is_demo", false),
  ]);
  return { searchesThisMonth: searches ?? 0, prospectsTotal: prospects ?? 0 };
}
