import Link from "next/link";
import { Shell, PageTitle, EmptyState } from "@/components/ui";
import { ConversationForm, StatusSelect } from "@/components/forms";
import { getConversations, getProspects } from "@/lib/data";
import { STATUS_LABEL, brl, type ProspectStatus } from "@/lib/types";


const COLUNAS: { titulo: string; statuses: ProspectStatus[] }[] = [
  { titulo: "Novos", statuses: ["novo", "aguardando_ok"] },
  { titulo: "Aprovados", statuses: ["aprovado"] },
  { titulo: "Abordados", statuses: ["abordado"] },
  { titulo: "Conversando", statuses: ["respondeu", "negociando"] },
  { titulo: "Fechados / perdidos", statuses: ["fechado", "perdido"] },
];

const DIRECAO: Record<string, string> = {
  enviada: "Você enviou",
  recebida: "Cliente respondeu",
  nota: "Nota",
};

export default async function CrmPage({
  searchParams,
}: {
  searchParams: Promise<{ prospect?: string }>;
}) {
  const { prospect: selectedId } = await searchParams;
  const real = (await getProspects()).filter((p) => !p.is_demo);
  const selected = selectedId ? real.find((p) => p.id === selectedId) : undefined;
  const conversations = selected ? await getConversations(selected.id) : [];

  return (
    <Shell>
      <PageTitle titulo="CRM" desc="Funil real das suas oportunidades: status, conversas registradas e vendas." />
      {real.length === 0 ? (
        <EmptyState titulo="CRM vazio" desc="As oportunidades do radar entram aqui automaticamente para você acompanhar até o fechamento." />
      ) : (
        <section className="grid gap-4 md:grid-cols-3 xl:grid-cols-5">
          {COLUNAS.map((col) => {
            const items = real.filter((p) => col.statuses.includes(p.status));
            return (
              <div key={col.titulo} className="card p-4">
                <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-cyan-200">
                  {col.titulo} ({items.length})
                </h2>
                <ul className="space-y-2">
                  {items.map((p) => (
                    <li key={p.id} className="rounded-lg border border-cyan-400/15 bg-navy-950/60 p-3 text-sm">
                      <Link href={`/crm?prospect=${p.id}`} className="font-semibold text-white hover:text-cyan-200">
                        {p.name}
                      </Link>
                      <p className="text-xs text-cyan-100/60">
                        {[p.city, `${p.score}/100`, STATUS_LABEL[p.status]].filter(Boolean).join(" · ")}
                      </p>
                      {p.value_cents > 0 && <p className="mt-1 text-xs text-cyan-100/75">{brl(p.value_cents)}</p>}
                      <div className="mt-2"><StatusSelect prospect={p} /></div>
                    </li>
                  ))}
                  {items.length === 0 && <li className="text-xs text-cyan-100/45">Nenhuma oportunidade aqui.</li>}
                </ul>
              </div>
            );
          })}
        </section>
      )}

      {selected && (
        <section className="card mt-6 p-5">
          <h2 className="font-bold text-white">Conversas com {selected.name}</h2>
          {conversations.length === 0 ? (
            <p className="mt-2 text-sm text-cyan-100/70">
              Nenhum registro ainda. Gere a mensagem em{" "}
              <Link href={`/mensagens?prospect=${selected.id}`} className="font-semibold text-cyan-300">Mensagens</Link>,
              envie pelo canal do cliente e confirme o envio para registrar aqui.
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {conversations.map((c) => (
                <li key={c.id} className="rounded-lg border border-cyan-400/15 bg-navy-950/60 p-3 text-sm">
                  <p className="text-xs font-bold uppercase tracking-wide text-cyan-300">
                    {DIRECAO[c.direction]} · {new Date(c.created_at).toLocaleString("pt-BR")}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-cyan-100/90">{c.body}</p>
                </li>
              ))}
            </ul>
          )}
          <ConversationForm prospectId={selected.id} />
        </section>
      )}
    </Shell>
  );
}

// Rota dinâmica (sessão + banco): sem prerender.
export const instant = false;
