import { Shell, PageTitle, DemoBadge, ScoreBar } from "@/components/ui";
import { prospectsDemo } from "@/lib/demo";

export default function PainelPage() {
  const total = prospectsDemo.length;
  const qualificados = prospectsDemo.filter((p) => p.score >= 70).length;
  const pipeline = prospectsDemo.reduce((s, p) => s + p.valor, 0);
  const media = Math.round(prospectsDemo.reduce((s, p) => s + p.score, 0) / total);
  const cards = [
    { rotulo: "Oportunidades no radar", valor: String(total) },
    { rotulo: "Qualificadas (70+)", valor: String(qualificados) },
    { rotulo: "Valor em negociação", valor: `R$ ${pipeline.toLocaleString("pt-BR")}` },
    { rotulo: "Pontuação média", valor: `${media}/100` },
  ];
  return (
    <Shell>
      <PageTitle titulo="Painel principal" desc="Indicadores comerciais da sua prospecção." />
      <div className="mb-4 flex items-center gap-2 text-xs text-cyan-100/60">
        <DemoBadge /> Indicadores abaixo são de demonstração até a primeira varredura real.
      </div>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <div key={c.rotulo} className="card p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-cyan-100/60">{c.rotulo}</p>
            <p className="mt-2 text-3xl font-extrabold text-white">{c.valor}</p>
          </div>
        ))}
      </section>
      <section className="card mt-6 p-5">
        <h2 className="mb-3 font-bold text-white">Melhores oportunidades <DemoBadge /></h2>
        <ul className="divide-y divide-cyan-400/10">
          {[...prospectsDemo].sort((a, b) => b.score - a.score).map((p) => (
            <li key={p.nome} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <p className="font-semibold text-white">{p.nome}</p>
                <p className="text-xs text-cyan-100/60">{p.segmento} · {p.cidade} · {p.status}</p>
              </div>
              <ScoreBar score={p.score} />
            </li>
          ))}
        </ul>
      </section>
    </Shell>
  );
}
