import { Shell, PageTitle, EmptyState } from "@/components/ui";
import { AdminActivateButton } from "@/components/forms";
import { getPlans, getUser, isAdmin } from "@/lib/data";
import { aiConfigured } from "@/lib/search";
import { brl } from "@/lib/types";


// Painel exclusivo do administrador: travado por radar_admin_roles.
// Quem não é admin não vê nenhum dado daqui.
export default async function AdminPage() {
  const { supabase, user } = await getUser();
  const admin = await isAdmin();

  if (!admin) {
    return (
      <Shell>
        <PageTitle titulo="Administração" desc="Painel exclusivo do administrador." />
        <EmptyState
          titulo="Acesso restrito"
          desc="Sua conta não está na lista de administradores do RADAR (tabela radar_admin_roles). Se você é a dona do sistema, peça a ativação do seu acesso de admin."
        />
      </Shell>
    );
  }

  const plans = await getPlans();
  const [{ data: profiles }, { data: subs }, eventsRes, entitlementsRes] = await Promise.all([
    supabase!.from("radar_profiles").select("*").order("created_at", { ascending: false }).limit(200),
    supabase!.from("radar_subscriptions").select("*").order("created_at", { ascending: false }).limit(200),
    supabase!.from("radar_payment_events").select("*").order("created_at", { ascending: false }).limit(100),
    supabase!.from("radar_plan_entitlements").select("*").order("updated_at", { ascending: false }).limit(200),
  ]);
  const paymentEvents = eventsRes.data ?? [];
  const entitlements = entitlementsRes.data ?? [];
  const vendasPendentes = Boolean(eventsRes.error || entitlementsRes.error);
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  // Receita/cancelamentos só do produto Radar: eventos de outros
  // produtos da Mah (ou sem nome de produto) não entram na conta.
  const eventosRadar = paymentEvents.filter((e) =>
    (e.product_name ?? "").toLowerCase().includes("radar de clientes")
  );
  const receitaMesCents = eventosRadar
    .filter((e) => new Date(e.created_at) >= monthStart)
    .reduce((sum, e) => {
      if (["order_approved", "subscription_renewed"].includes(e.event_type))
        return sum + (e.amount_cents ?? 0);
      if (["order_refunded", "chargeback"].includes(e.event_type))
        return sum - (e.amount_cents ?? 0);
      return sum;
    }, 0);
  const cancelamentos = eventosRadar.filter((e) =>
    ["subscription_canceled", "order_refunded", "chargeback"].includes(e.event_type)
  ).length;
  const profileById = new Map((profiles ?? []).map((p) => [p.id, p]));
  const planName = (id: string) => plans.find((p) => p.id === id)?.name ?? id;
  const pendentes = (subs ?? []).filter((s) => s.status === "pendente");

  const integracoes = [
    { nome: "Site público (Vercel)", estado: "No ar — radar-de-clientes-ia.vercel.app" },
    { nome: "Supabase Auth + banco radar_* com RLS", estado: "Conectado" },
    { nome: "Pesquisa real em fontes públicas", estado: "Ativa (busca gratuita server-side)" },
    { nome: "IA (Gemini/Groq) na extração e mensagens", estado: aiConfigured() ? "Chave configurada no servidor" : "Sem chave neste projeto — usando extração estruturada conferida na fonte" },
    { nome: "Pagamentos Kiwify (Premium R$ 149/mês)", estado: vendasPendentes ? "Código pronto — falta aplicar a migration da Fase 4 e cadastrar o webhook na Kiwify" : "Webhook ativo: aprovado libera, cancelamento suspende" },
  ];

  return (
    <Shell>
      <PageTitle titulo="Administração" desc={`Olá, admin${user?.email ? ` (${user.email})` : ""}. Usuários, planos e integrações reais.`} />

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          { rotulo: "Usuários do RADAR", valor: String(profiles?.length ?? 0) },
          { rotulo: "Interesses pendentes", valor: String(pendentes.length) },
          { rotulo: "Assinaturas ativas", valor: String((subs ?? []).filter((s) => s.status === "ativa").length) },
        ].map((c) => (
          <div key={c.rotulo} className="card p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-cyan-100/60">{c.rotulo}</p>
            <p className="mt-2 text-3xl font-extrabold text-white">{c.valor}</p>
          </div>
        ))}
      </section>

      <section className="card mt-6 p-5">
        <h2 className="mb-3 font-bold text-white">Interesses em planos pagos</h2>
        {(subs ?? []).length === 0 ? (
          <p className="text-sm text-cyan-100/70">Nenhum registro ainda.</p>
        ) : (
          <ul className="divide-y divide-cyan-400/10 text-sm">
            {(subs ?? []).map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-semibold text-white">
                    {profileById.get(s.user_id)?.display_name ?? s.user_id.slice(0, 8)} — plano {planName(s.plan_id)}{" "}
                    ({brl(plans.find((p) => p.id === s.plan_id)?.price_cents ?? 0)}/mês)
                  </p>
                  <p className="text-xs text-cyan-100/60">
                    {new Date(s.created_at).toLocaleString("pt-BR")} · status: {s.status}
                  </p>
                </div>
                {s.status === "pendente" && <AdminActivateButton subscriptionId={s.id} />}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card mt-6 p-5">
        <h2 className="mb-3 font-bold text-white">Usuários e planos</h2>
        {(profiles ?? []).length === 0 ? (
          <p className="text-sm text-cyan-100/70">Nenhum perfil criado ainda.</p>
        ) : (
          <ul className="divide-y divide-cyan-400/10 text-sm">
            {(profiles ?? []).map((p) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-2 py-3">
                <span className="font-semibold text-white">{p.display_name ?? p.id.slice(0, 8)}</span>
                <span className="text-cyan-100/75">
                  Plano {planName(p.plan)} · desde {new Date(p.created_at).toLocaleDateString("pt-BR")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card mt-6 p-5">
        <h2 className="mb-3 font-bold text-white">Vendas (Kiwify)</h2>
        {vendasPendentes ? (
          <p className="text-sm text-cyan-100/70">
            Tabelas de pagamento ainda não criadas no banco — falta aplicar a migration
            da Fase 4 no SQL Editor. Nenhuma venda registrada até aqui.
          </p>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                { rotulo: "Assinantes pagantes ativos", valor: String(entitlements.filter((e) => e.status === "ativa").length) },
                { rotulo: "Receita do mês (eventos)", valor: brl(receitaMesCents) },
                { rotulo: "Cancelamentos/reembolsos", valor: String(cancelamentos) },
              ].map((c) => (
                <div key={c.rotulo} className="rounded-xl border border-cyan-400/15 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-cyan-100/60">{c.rotulo}</p>
                  <p className="mt-1 text-2xl font-extrabold text-white">{c.valor}</p>
                </div>
              ))}
            </div>
            {paymentEvents.length === 0 ? (
              <p className="mt-4 text-sm text-cyan-100/70">Nenhum evento de pagamento recebido ainda.</p>
            ) : (
              <ul className="mt-4 divide-y divide-cyan-400/10 text-sm">
                {paymentEvents.slice(0, 20).map((e) => (
                  <li key={e.id} className="flex flex-wrap justify-between gap-2 py-3">
                    <span className="font-semibold text-white">
                      {e.event_type} · {e.customer_email ?? "sem e-mail"}
                    </span>
                    <span className="text-cyan-100/75">
                      {e.amount_cents != null ? `${brl(e.amount_cents)} · ` : ""}
                      {e.result ?? ""} · {new Date(e.created_at).toLocaleString("pt-BR")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      <section className="card mt-6 p-5">
        <h2 className="mb-3 font-bold text-white">Integrações (estado real)</h2>
        <ul className="divide-y divide-cyan-400/10 text-sm">
          {integracoes.map((i) => (
            <li key={i.nome} className="flex flex-wrap justify-between gap-2 py-3">
              <span className="font-semibold text-white">{i.nome}</span>
              <span className="text-cyan-100/75">{i.estado}</span>
            </li>
          ))}
        </ul>
      </section>
    </Shell>
  );
}

// Rota dinâmica (sessão + banco): sem prerender.
export const instant = false;
