import { Shell, PageTitle, ProspectCard, EmptyState } from "@/components/ui";
import { RadarSearchForm } from "@/components/forms";
import { ensureProfile, getPlans, getProspects, getSearches, getUsage, getUser } from "@/lib/data";
import { effectiveLimits } from "@/lib/types";


export default async function RadarPage() {
  const { user } = await getUser();
  const profile = await ensureProfile();
  const [prospects, searches, plans] = await Promise.all([getProspects(), getSearches(), getPlans()]);
  const plan = plans.find((p) => p.id === profile?.plan) ?? plans[0];
  const limits = plan ? effectiveLimits(plan) : { search: 3, prospect: 20 };
  const usage = user ? await getUsage(user.id) : { searchesThisMonth: 0, prospectsTotal: 0 };
  const real = prospects.filter((p) => !p.is_demo);
  const latestSearchId = searches[0]?.id;
  const latest = latestSearchId ? real.filter((p) => p.search_id === latestSearchId) : [];

  return (
    <Shell>
      <PageTitle titulo="Radar de Clientes" desc="Pesquisa real em fontes públicas: empresas encontradas com canal, contato público e fonte verificável, qualificadas de 0 a 100." />
      <RadarSearchForm
        usageText={`Plano ${plan?.name ?? "Gratuito"}: ${usage.searchesThisMonth}/${limits.search} varreduras neste mês · ${usage.prospectsTotal}/${limits.prospect} oportunidades salvas. Contato só entra se constar na fonte pública; nada é enviado sem sua aprovação.`}
      />
      {latest.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 text-lg font-bold text-white">
            Última varredura: “{searches[0].query}”
          </h2>
          <section className="grid gap-4 md:grid-cols-2">
            {latest.map((p) => <ProspectCard key={p.id} prospect={p} />)}
          </section>
        </>
      )}
      <h2 className="mb-3 mt-8 text-lg font-bold text-white">Todas as oportunidades ({real.length})</h2>
      {real.length === 0 ? (
        <EmptyState titulo="Nenhuma oportunidade ainda"
          desc="Rode a primeira varredura acima, por exemplo: pizzarias em Macaúbas-BA sem site." />
      ) : (
        <section className="grid gap-4 md:grid-cols-2">
          {real.map((p) => <ProspectCard key={p.id} prospect={p} />)}
        </section>
      )}
    </Shell>
  );
}

// Rota dinâmica (sessão + banco): sem prerender.
export const instant = false;
