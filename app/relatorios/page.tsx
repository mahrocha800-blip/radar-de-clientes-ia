import { Shell, PageTitle, DemoBadge } from "@/components/ui";
import { prospectsDemo } from "@/lib/demo";

export default function RelatoriosPage() {
  const porStatus = prospectsDemo.reduce<Record<string, number>>((acc, p) => {
    acc[p.status] = (acc[p.status] ?? 0) + 1;
    return acc;
  }, {});
  return (
    <Shell>
      <PageTitle titulo="Relatórios" desc="Resultados da prospecção: o que foi encontrado, qualificado e abordado." />
      <div className="mb-4 flex items-center gap-2 text-xs text-cyan-100/60">
        <DemoBadge /> Relatório de demonstração — números reais entram com as varreduras reais.
      </div>
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-3 font-bold text-white">Oportunidades por etapa</h2>
          <ul className="space-y-2 text-sm">
            {Object.entries(porStatus).map(([status, qtd]) => (
              <li key={status} className="flex justify-between border-b border-cyan-400/10 pb-2">
                <span>{status}</span><span className="font-mono font-bold text-cyan-200">{qtd}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="card p-5">
          <h2 className="mb-3 font-bold text-white">Inteligência comercial</h2>
          <p className="text-sm text-cyan-100/80">
            Nesta etapa, as sugestões aparecem aqui a partir dos resultados reais:
            quais segmentos respondem mais, quais mensagens convertem e onde vale
            reforçar a prospecção. Sem dados reais, nenhuma conclusão é inventada.
          </p>
        </div>
      </section>
    </Shell>
  );
}
