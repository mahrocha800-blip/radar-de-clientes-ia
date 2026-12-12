import { Shell, PageTitle, DemoBadge } from "@/components/ui";
import { prospectsDemo } from "@/lib/demo";

const etapas = ["Novo", "Qualificado", "Contatado", "Negociando", "Fechado"];

export default function CrmPage() {
  return (
    <Shell>
      <PageTitle titulo="CRM" desc="Acompanhe oportunidades, conversas e vendas em um funil só." />
      <div className="mb-4"><DemoBadge /></div>
      <section className="grid gap-4 md:grid-cols-3 xl:grid-cols-5">
        {etapas.map((etapa) => (
          <div key={etapa} className="card p-4">
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-cyan-200">{etapa}</h2>
            <ul className="space-y-2">
              {prospectsDemo.filter((p) => p.status === etapa).map((p) => (
                <li key={p.nome} className="rounded-lg border border-cyan-400/15 bg-navy-950/60 p-3 text-sm">
                  <p className="font-semibold text-white">{p.nome}</p>
                  <p className="text-xs text-cyan-100/60">{p.cidade} · {p.score}/100</p>
                  <p className="mt-1 text-xs text-cyan-100/75">R$ {p.valor.toLocaleString("pt-BR")}</p>
                </li>
              ))}
              {prospectsDemo.filter((p) => p.status === etapa).length === 0 && (
                <li className="text-xs text-cyan-100/45">Nenhuma oportunidade aqui ainda.</li>
              )}
            </ul>
          </div>
        ))}
      </section>
    </Shell>
  );
}
