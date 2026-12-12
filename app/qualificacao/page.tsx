import { Shell, PageTitle, ScoreBar, EmptyState } from "@/components/ui";
import { StatusSelect } from "@/components/forms";
import { getProspects } from "@/lib/data";


export default async function QualificacaoPage() {
  const real = (await getProspects()).filter((p) => !p.is_demo);
  return (
    <Shell>
      <PageTitle titulo="Qualificação" desc="Cada oportunidade real pontuada de 0 a 100: canal público, contato divulgado, sinais de necessidade e relevância para a sua oferta." />
      {real.length === 0 ? (
        <EmptyState titulo="Nada para qualificar ainda" desc="Rode uma varredura no Radar de Clientes e as oportunidades aparecem aqui pontuadas." />
      ) : (
        <div className="card overflow-x-auto p-5">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-cyan-100/50">
              <tr><th className="py-2">Oportunidade</th><th>Pontuação</th><th>Motivo</th><th>Status</th></tr>
            </thead>
            <tbody className="divide-y divide-cyan-400/10">
              {real.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 font-semibold text-white">
                    {p.name}
                    <span className="block text-xs font-normal text-cyan-100/55">
                      {[p.segment, p.city].filter(Boolean).join(" · ")}
                    </span>
                  </td>
                  <td><ScoreBar score={p.score} /></td>
                  <td className="max-w-xs text-cyan-100/80">{p.signals ?? "—"}</td>
                  <td><StatusSelect prospect={p} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  );
}

// Rota dinâmica (sessão + banco): sem prerender.
export const instant = false;
