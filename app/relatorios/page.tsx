import { Shell, PageTitle, EmptyState } from "@/components/ui";
import { getConversations, getProspects, getSearches } from "@/lib/data";
import { STATUS_LABEL, brl, type ProspectStatus } from "@/lib/types";


export default async function RelatoriosPage() {
  const [prospects, searches, conversations] = await Promise.all([
    getProspects(), getSearches(), getConversations(),
  ]);
  const real = prospects.filter((p) => !p.is_demo);
  const porStatus = real.reduce<Record<string, number>>((acc, p) => {
    acc[p.status] = (acc[p.status] ?? 0) + 1;
    return acc;
  }, {});
  const abordados = real.filter((p) => ["abordado", "respondeu", "negociando", "fechado"].includes(p.status)).length;
  const responderam = real.filter((p) => ["respondeu", "negociando", "fechado"].includes(p.status)).length;
  const fechados = real.filter((p) => p.status === "fechado");
  const receita = fechados.reduce((s, p) => s + p.value_cents, 0);
  const taxaResposta = abordados ? Math.round((responderam / abordados) * 100) : 0;
  const porCanal = real.reduce<Record<string, number>>((acc, p) => {
    const c = p.channel ?? "outro";
    acc[c] = (acc[c] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <Shell>
      <PageTitle titulo="Relatórios" desc="Resultados reais da sua prospecção — só números do seu banco, nada de demonstração." />
      {real.length === 0 ? (
        <EmptyState titulo="Sem dados reais ainda" desc="Depois da primeira varredura e das abordagens, os relatórios aparecem aqui com números verdadeiros." />
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { rotulo: "Oportunidades", valor: String(real.length) },
              { rotulo: "Varreduras realizadas", valor: String(searches.length) },
              { rotulo: "Taxa de resposta", valor: abordados ? `${taxaResposta}%` : "—" },
              { rotulo: "Receita fechada (estimada)", valor: brl(receita) },
            ].map((c) => (
              <div key={c.rotulo} className="card p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-cyan-100/60">{c.rotulo}</p>
                <p className="mt-2 text-3xl font-extrabold text-white">{c.valor}</p>
              </div>
            ))}
          </section>
          <section className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="card p-5">
              <h2 className="mb-3 font-bold text-white">Oportunidades por etapa</h2>
              <ul className="space-y-2 text-sm">
                {(Object.keys(STATUS_LABEL) as ProspectStatus[])
                  .filter((s) => porStatus[s])
                  .map((s) => (
                    <li key={s} className="flex justify-between border-b border-cyan-400/10 pb-2">
                      <span>{STATUS_LABEL[s]}</span>
                      <span className="font-mono font-bold text-cyan-200">{porStatus[s]}</span>
                    </li>
                  ))}
              </ul>
            </div>
            <div className="card p-5">
              <h2 className="mb-3 font-bold text-white">Canais e conversas</h2>
              <ul className="space-y-2 text-sm">
                {Object.entries(porCanal).map(([canal, qtd]) => (
                  <li key={canal} className="flex justify-between border-b border-cyan-400/10 pb-2">
                    <span className="capitalize">{canal}</span>
                    <span className="font-mono font-bold text-cyan-200">{qtd}</span>
                  </li>
                ))}
                <li className="flex justify-between pb-2">
                  <span>Registros de conversa no CRM</span>
                  <span className="font-mono font-bold text-cyan-200">{conversations.length}</span>
                </li>
              </ul>
              <p className="mt-3 text-xs text-cyan-100/55">
                Inteligência comercial: conforme as respostas chegarem, compare canal e pontuação
                das oportunidades que responderam para reforçar onde funciona.
              </p>
            </div>
          </section>
        </>
      )}
    </Shell>
  );
}

// Rota dinâmica (sessão + banco): sem prerender.
export const instant = false;
