import Link from "next/link";
import { Shell, PageTitle, ScoreBar, EmptyState } from "@/components/ui";
import { ensureProfile, getPlans, getProspects, getSearches, getUsage, getUser } from "@/lib/data";
import { STATUS_LABEL, brl, effectiveLimits } from "@/lib/types";


export default async function PainelPage() {
  const { user } = await getUser();
  const profile = await ensureProfile();
  const [prospects, searches, plans] = await Promise.all([getProspects(), getSearches(), getPlans()]);
  const real = prospects.filter((p) => !p.is_demo);
  const plan = plans.find((p) => p.id === profile?.plan) ?? plans[0];
  const limits = plan ? effectiveLimits(plan) : { search: 3, prospect: 20 };
  const usage = user ? await getUsage(user.id) : { searchesThisMonth: 0, prospectsTotal: 0 };
  const qualificados = real.filter((p) => p.score >= 70).length;
  const pipeline = real
    .filter((p) => !["fechado", "perdido"].includes(p.status))
    .reduce((s, p) => s + p.value_cents, 0);
  const fechadas = real.filter((p) => p.status === "fechado").length;
  const media = real.length ? Math.round(real.reduce((s, p) => s + p.score, 0) / real.length) : 0;
  const cards = [
    { rotulo: "Oportunidades reais", valor: String(real.length) },
    { rotulo: "Qualificadas (70+)", valor: String(qualificados) },
    { rotulo: "Valor em negociação", valor: brl(pipeline) },
    { rotulo: "Vendas fechadas", valor: String(fechadas) },
    { rotulo: "Pontuação média", valor: real.length ? `${media}/100` : "—" },
    { rotulo: "Varreduras no mês", valor: `${usage.searchesThisMonth}/${limits.search}` },
  ];
  return (
    <Shell>
      <PageTitle titulo="Painel principal" desc={`Indicadores reais da sua prospecção${profile?.display_name ? `, ${profile.display_name}` : ""}. Plano ${plan?.name ?? "Gratuito"}.`} />
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => (
          <div key={c.rotulo} className="card p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-cyan-100/60">{c.rotulo}</p>
            <p className="mt-2 text-3xl font-extrabold text-white">{c.valor}</p>
          </div>
        ))}
      </section>

      <section className="card mt-6 p-5">
        <h2 className="mb-3 font-bold text-white">Melhores oportunidades</h2>
        {real.length === 0 ? (
          <EmptyState titulo="Nenhuma oportunidade real ainda"
            desc="Cadastre seu negócio e rode a primeira varredura no Radar de Clientes para encontrar compradores em fontes públicas." />
        ) : (
          <ul className="divide-y divide-cyan-400/10">
            {real.slice(0, 8).map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-semibold text-white">{p.name}</p>
                  <p className="text-xs text-cyan-100/60">
                    {[p.segment, p.city, STATUS_LABEL[p.status]].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <ScoreBar score={p.score} />
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/radar" className="btn-primary !px-3 !py-1.5 text-sm">Rodar radar</Link>
          <Link href="/negocio" className="btn-ghost !px-3 !py-1.5 text-sm">Meu negócio</Link>
        </div>
      </section>

      {searches.length > 0 && (
        <section className="card mt-6 p-5">
          <h2 className="mb-3 font-bold text-white">Varreduras recentes</h2>
          <ul className="divide-y divide-cyan-400/10 text-sm">
            {searches.slice(0, 5).map((s) => (
              <li key={s.id} className="py-3">
                <p className="font-semibold text-white">{s.query}</p>
                <p className="text-xs text-cyan-100/60">
                  {new Date(s.created_at).toLocaleString("pt-BR")} · {s.summary ?? ""}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Shell>
  );
}

// Rota dinâmica (sessão + banco): sem prerender.
export const instant = false;
