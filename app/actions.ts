"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ensureProfile, getBusiness, getPlans, getUsage } from "@/lib/data";
import { generateMessage } from "@/lib/message";
import { effectiveLimits, type PlanId, type ProspectStatus } from "@/lib/types";

// Ações do servidor: toda escrita passa pelo RLS (dono = usuário logado).

async function requireUser() {
  const supabase = await createClient();
  if (!supabase) throw new Error("Supabase não configurado.");
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return { supabase, user: data.user };
}

function revalidateAll() {
  for (const p of ["/painel", "/negocio", "/radar", "/qualificacao", "/contatos", "/mensagens", "/crm", "/relatorios", "/planos", "/admin"])
    revalidatePath(p);
}

// ---------- negócio e produtos ----------

export async function saveBusiness(formData: FormData) {
  const { supabase, user } = await requireUser();
  await ensureProfile();
  const name = String(formData.get("name") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim() || null;
  const audience = String(formData.get("audience") ?? "").trim() || null;
  if (!name) return { error: "Informe o nome do negócio." };

  const existing = await getBusiness();
  const payload = { user_id: user.id, name, city, audience, updated_at: new Date().toISOString() };
  const { error } = existing
    ? await supabase.from("radar_businesses").update(payload).eq("id", existing.id)
    : await supabase.from("radar_businesses").insert(payload);
  if (error) return { error: `Não foi possível salvar: ${error.message}` };
  revalidateAll();
  return { ok: true };
}

export async function addProduct(formData: FormData) {
  const { supabase, user } = await requireUser();
  const business = await getBusiness();
  if (!business) return { error: "Salve o negócio antes de adicionar produtos." };
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const price = Number(String(formData.get("price") ?? "0").replace(",", "."));
  if (!name) return { error: "Informe o nome do produto/serviço." };
  const { error } = await supabase.from("radar_products").insert({
    business_id: business.id,
    user_id: user.id,
    name,
    description,
    price_cents: Number.isFinite(price) ? Math.round(price * 100) : 0,
  });
  if (error) return { error: `Não foi possível salvar: ${error.message}` };
  revalidateAll();
  return { ok: true };
}

export async function deleteProduct(id: string) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("radar_products").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { error: error.message };
  revalidateAll();
  return { ok: true };
}

// ---------- oportunidades (manual + CRM) ----------

export async function addProspectManual(formData: FormData) {
  const { supabase, user } = await requireUser();
  const profile = await ensureProfile();
  const plans = await getPlans();
  const plan = plans.find((p) => p.id === profile?.plan) ?? plans[0];
  const usage = await getUsage(user.id);
  if (plan && usage.prospectsTotal >= effectiveLimits(plan).prospect) {
    return { error: `Limite de ${effectiveLimits(plan).prospect} oportunidades do plano ${plan.name} atingido.` };
  }
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Informe o nome da oportunidade." };
  const business = await getBusiness();
  const { error } = await supabase.from("radar_prospects").insert({
    user_id: user.id,
    business_id: business?.id ?? null,
    name,
    segment: String(formData.get("segment") ?? "").trim() || null,
    city: String(formData.get("city") ?? "").trim() || null,
    channel: String(formData.get("channel") ?? "outro"),
    contact: String(formData.get("contact") ?? "").trim() || null,
    source_label: "Cadastro manual do usuário",
    score: 50,
    signals: "adicionado manualmente",
    status: "novo",
    value_cents: Math.round(Number(String(formData.get("value") ?? "0").replace(",", ".")) * 100) || 0,
    is_demo: false,
  });
  if (error) return { error: `Não foi possível salvar: ${error.message}` };
  revalidateAll();
  return { ok: true };
}

export async function updateProspectStatus(id: string, status: ProspectStatus) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("radar_prospects")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id).eq("user_id", user.id);
  if (error) return { error: error.message };
  revalidateAll();
  return { ok: true };
}

export async function deleteProspect(id: string) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("radar_prospects").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { error: error.message };
  revalidateAll();
  return { ok: true };
}

export async function addConversation(
  prospectId: string,
  direction: "enviada" | "recebida" | "nota",
  body: string
) {
  const { supabase, user } = await requireUser();
  if (!body.trim()) return { error: "Escreva o registro antes de salvar." };
  // Confere a posse da oportunidade antes de anexar a conversa.
  const { data: prospect } = await supabase
    .from("radar_prospects").select("id").eq("id", prospectId).eq("user_id", user.id).maybeSingle();
  if (!prospect) return { error: "Oportunidade não encontrada." };
  const { error } = await supabase.from("radar_conversations").insert({
    user_id: user.id, prospect_id: prospectId, direction, body: body.trim(),
  });
  if (error) return { error: error.message };
  revalidateAll();
  return { ok: true };
}

// ---------- mensagens ----------

export async function generateProspectMessage(prospectId: string) {
  const { supabase, user } = await requireUser();
  const { data: prospect } = await supabase
    .from("radar_prospects").select("*").eq("id", prospectId).eq("user_id", user.id).maybeSingle();
  if (!prospect) return { error: "Oportunidade não encontrada." };
  const business = await getBusiness();
  const { data: products } = await supabase
    .from("radar_products").select("*").eq("user_id", user.id)
    .order("created_at", { ascending: true }).limit(1);
  const product = products?.[0];
  const { message, usedAi } = await generateMessage({
    prospectName: prospect.name,
    segment: prospect.segment,
    city: prospect.city,
    signals: prospect.signals,
    channel: prospect.channel,
    businessName: business?.name ?? null,
    productName: product?.name ?? null,
    productDescription: product?.description ?? null,
    priceCents: product?.price_cents ?? (prospect.value_cents || null),
    audience: business?.audience ?? null,
  });
  await supabase.from("radar_prospects")
    .update({ message, updated_at: new Date().toISOString() })
    .eq("id", prospectId).eq("user_id", user.id);
  revalidateAll();
  return { ok: true, message, usedAi };
}

export async function saveProspectMessage(prospectId: string, message: string) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("radar_prospects")
    .update({ message: message.trim(), updated_at: new Date().toISOString() })
    .eq("id", prospectId).eq("user_id", user.id);
  if (error) return { error: error.message };
  revalidateAll();
  return { ok: true };
}

// Só registra como enviada depois que o usuário confirma que enviou.
export async function confirmMessageSent(prospectId: string, message: string) {
  const { supabase, user } = await requireUser();
  const { data: prospect } = await supabase
    .from("radar_prospects").select("id, status").eq("id", prospectId).eq("user_id", user.id).maybeSingle();
  if (!prospect) return { error: "Oportunidade não encontrada." };
  const { error } = await supabase.from("radar_conversations").insert({
    user_id: user.id, prospect_id: prospectId, direction: "enviada", body: message.trim(),
  });
  if (error) return { error: error.message };
  if (["novo", "aguardando_ok", "aprovado"].includes(prospect.status)) {
    await supabase.from("radar_prospects")
      .update({ status: "abordado", updated_at: new Date().toISOString() })
      .eq("id", prospectId).eq("user_id", user.id);
  }
  revalidateAll();
  return { ok: true };
}

// ---------- planos: registro de interesse (sem cobrança automática) ----------

export async function registerPlanInterest(planId: PlanId) {
  const { supabase, user } = await requireUser();
  await ensureProfile();
  if (planId === "gratuito") return { error: "Você já pode usar o plano Gratuito." };
  const { error } = await supabase.from("radar_subscriptions").insert({
    user_id: user.id, plan_id: planId, status: "pendente",
  });
  if (error) {
    return {
      error:
        "Não foi possível registrar o interesse agora (a ativação manual depende da migration 002 no banco). Fale com a administradora pelo WhatsApp para assinar.",
    };
  }
  revalidateAll();
  return { ok: true };
}

// ---------- admin: ativação manual de plano ----------

export async function adminActivatePlan(subscriptionId: string) {
  const { supabase } = await requireUser();
  const { data: isAdm } = await supabase.rpc("radar_is_admin");
  if (isAdm !== true) return { error: "Acesso restrito ao administrador." };
  const { data: sub } = await supabase
    .from("radar_subscriptions").select("*").eq("id", subscriptionId).maybeSingle();
  if (!sub) return { error: "Assinatura não encontrada." };
  const { error: e1 } = await supabase
    .from("radar_subscriptions")
    .update({ status: "ativa", updated_at: new Date().toISOString() })
    .eq("id", subscriptionId);
  if (e1) return { error: `Não foi possível ativar (migration 002 aplicada?): ${e1.message}` };
  const { error: e2 } = await supabase
    .from("radar_profiles")
    .update({ plan: sub.plan_id, updated_at: new Date().toISOString() })
    .eq("id", sub.user_id);
  if (e2) return { error: `Assinatura ativa, mas o plano do perfil não atualizou: ${e2.message}` };
  revalidateAll();
  return { ok: true };
}

export async function signOut() {
  const supabase = await createClient();
  if (supabase) await supabase.auth.signOut();
  redirect("/login");
}
