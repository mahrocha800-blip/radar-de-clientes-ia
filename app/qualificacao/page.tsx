import { Shell, PageTitle, DemoBadge, ScoreBar } from "@/components/ui";
import { prospectsDemo } from "@/lib/demo";

export default function QualificacaoPage() {
  return (
    <Shell>
      <PageTitle titulo="Qualificação" desc="Cada oportunidade pontuada de 0 a 100: necessidade, capacidade de pagar, canal público e urgência." />
      <div className="card overflow-x-auto p-5">
        <div className="mb-3"><DemoBadge /></div>
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-cyan-100/50">
            <tr><th className="py-2">Oportunidade</th><th>Pontuação</th><th>Motivo</th><th>Status</th></tr>
          </thead>
          <tbody className="divide-y divide-cyan-400/10">
            {[...prospectsDemo].sort((a, b) => b.score - a.score).map((p) => (
              <tr key={p.nome}>
                <td className="py-3 font-semibold text-white">{p.nome}<span className="block text-xs font-normal text-cyan-100/55">{p.cidade}</span></td>
                <td><ScoreBar score={p.score} /></td>
                <td className="text-cyan-100/80">{p.motivo}</td>
                <td>{p.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
