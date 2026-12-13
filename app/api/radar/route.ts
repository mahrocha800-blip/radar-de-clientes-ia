import { NextResponse, type NextRequest } from "next/server";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { createClient as createSupabaseJs, type SupabaseClient } from "@supabase/supabase-js";
import { runResearch, normalizeName } from "@/lib/search";
import { effectiveLimits, type Plan } from "@/lib/types";

export const maxDuration = 120;

// Varredura real do Radar: busca em fontes públicas, qualifica, confere
// contato contra a fonte, deduplica e salva em radar_prospects respeitando
// os limites do plano (conferidos no servidor, não só na tela).
// Autenticação: sessão por cookie (navegador) ou Bearer token.

async function getAuthedClient(request: NextRequest) {
  const auth = request.headers.get("authorization");
  if (auth?.startsWith("Bearer ") && process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const token = auth.slice(7);
    const supabase = createSupabaseJs(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { global: { headers: { Authorization: `Bearer ${token}` } } }
    );
    const { data } = await supabase.auth.getUser(token);
    return { supabase: supabase as SupabaseClient, user: data.user };
  }
  const supabase = await createServerSupabase();
  if (!supabase) return { supabase: null, user: null };
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}

export async function POST(request: NextRequest) {
  const { supabase, user } = await getAuthedClient(request);
  if (!supabase || !user) {
    return NextResponse.json({ error: "Faça login para rodar o radar." }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const query = String(body.query ?? "").trim();
  if (query.length < 4) {
    return NextResponse.json(
      { error: "Descreva o que procura, ex.: pizzarias em Macaúbas-BA sem site." },
      { status: 400 }
    );
  }

  // Perfil + plano + uso (limites no servidor).
  let { data: profile } = await supabase
    .from("radar_profiles").select("*").eq("id", user.id).maybeSingle();
  if (!profile) {
    const { data } = await supabase.from("radar_profiles")
      .insert({ id: user.id, display_name: user.email?.split("@")[0] ?? null, plan: "gratuito" })
      .select("*").single();
    profile = data;
  }
  const { data: plans } = await supabase.from("radar_plans").select("*");
  const plan = ((plans ?? []) as Plan[]).find((p) => p.id === profile?.plan)
    ?? ((plans ?? []) as Plan[])[0];
  if (!plan) return NextResponse.json({ error: "Planos não encontrados no banco." }, { status: 500 });
  const limits = effectiveLimits(plan);

  const start = new Date();
  start.setDate(1); start.setHours(0, 0, 0, 0);
  const [{ count: searchesMonth }, { count: prospectsTotal }] = await Promise.all([
    supabase.from("radar_searches").select("id", { count: "exact", head: true })
      .eq("user_id", user.id).gte("created_at", start.toISOString()),
    supabase.from("radar_prospects").select("id", { count: "exact", head: true })
      .eq("user_id", user.id).eq("is_demo", false),
  ]);
  if ((searchesMonth ?? 0) >= limits.search) {
    return NextResponse.json(
      { error: `Limite de ${limits.search} varreduras/mês do plano ${plan.name} atingido. Faça upgrade ou aguarde o próximo mês.` },
      { status: 403 }
    );
  }
  const remaining = limits.prospect - (prospectsTotal ?? 0);
  if (remaining <= 0) {
    return NextResponse.json(
      { error: `Limite de ${limits.prospect} oportunidades do plano ${plan.name} atingido. Exclua oportunidades antigas ou faça upgrade.` },
      { status: 403 }
    );
  }

  // Contexto do negócio para qualificar melhor.
  const { data: business } = await supabase
    .from("radar_businesses").select("*").eq("user_id", user.id)
    .order("created_at", { ascending: true }).limit(1).maybeSingle();
  const { data: products } = await supabase
    .from("radar_products").select("name, description, price_cents")
    .eq("user_id", user.id).limit(5);
  const context = business
    ? `${business.name}${business.city ? `, ${business.city}` : ""}${business.audience ? `, público: ${business.audience}` : ""}. Vende: ${(products ?? []).map((p) => p.name).join(", ") || "produtos/serviços"}.`
    : "profissional/MEI procurando compradores";

  let research;
  try {
    research = await runResearch(query, context);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "A pesquisa falhou agora. Tente de novo." },
      { status: 502 }
    );
  }

  // Dedupe contra o que já está salvo (nome normalizado e telefone).
  const { data: existing } = await supabase
    .from("radar_prospects").select("name, contact").eq("user_id", user.id).limit(1000);
  const existingNames = new Set((existing ?? []).map((p) => normalizeName(p.name)));
  const existingPhones = new Set(
    (existing ?? []).map((p) => (p.contact ?? "").replace(/\D/g, "")).filter((d) => d.length >= 10)
  );
  const fresh = research.prospects.filter((p) => {
    const phone = (p.contact ?? "").replace(/\D/g, "");
    if (existingNames.has(normalizeName(p.name))) return false;
    if (phone.length >= 10 && existingPhones.has(phone)) return false;
    return true;
  }).slice(0, Math.min(remaining, 15));

  const { data: search, error: searchError } = await supabase
    .from("radar_searches")
    .insert({
      user_id: user.id,
      business_id: business?.id ?? null,
      query,
      summary:
        `${fresh.length} oportunidades novas de ${research.rawCount} resultados públicos` +
        `${research.usedAi ? " (extração com IA conferida na fonte)" : " (extração estruturada conferida na fonte)"}` +
        `${fresh.some((p) => (p.segment ?? "").includes("próxima")) ? `; ${fresh.filter((p) => (p.segment ?? "").includes("próxima")).length} de categoria próxima da pedida (rotuladas)` : ""}` +
        `${fresh.some((p) => !p.contact) ? `; ${fresh.filter((p) => !p.contact).length} sem contato público na fonte` : ""}.`,
    })
    .select("*").single();
  if (searchError) {
    return NextResponse.json({ error: `Não foi possível salvar a varredura: ${searchError.message}` }, { status: 500 });
  }

  let saved: unknown[] = [];
  if (fresh.length) {
    const { data, error } = await supabase.from("radar_prospects").insert(
      fresh.map((p) => ({
        user_id: user.id,
        business_id: business?.id ?? null,
        search_id: search.id,
        name: p.name,
        segment: p.segment,
        city: p.city,
        channel: p.channel,
        contact: p.contact,
        source_label: p.source_label,
        source_url: p.source_url,
        score: p.score,
        signals: p.signals,
        status: "aguardando_ok",
        value_cents: products?.[0]?.price_cents ?? 0,
        is_demo: false,
      }))
    ).select("*");
    if (error) {
      return NextResponse.json({ error: `Não foi possível salvar as oportunidades: ${error.message}` }, { status: 500 });
    }
    saved = data ?? [];
  }

  return NextResponse.json({
    ok: true,
    query,
    found: research.prospects.length,
    saved: saved.length,
    duplicatesSkipped: research.prospects.length - fresh.length,
    relatedCount: fresh.filter((p) => (p.segment ?? "").includes("próxima")).length,
    noContactCount: fresh.filter((p) => !p.contact).length,
    usedAi: research.usedAi,
    usage: {
      searchesThisMonth: (searchesMonth ?? 0) + 1,
      searchLimit: limits.search,
      prospectsTotal: (prospectsTotal ?? 0) + saved.length,
      prospectLimit: limits.prospect,
    },
    prospects: saved,
  });
}
