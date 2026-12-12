import { Shell, PageTitle, ProspectCard, EmptyState } from "@/components/ui";
import { ManualProspectForm } from "@/components/forms";
import { getProspects } from "@/lib/data";


export default async function ContatosPage() {
  const real = (await getProspects()).filter((p) => !p.is_demo);
  return (
    <Shell>
      <PageTitle titulo="Contatos comerciais" desc="Somente canais comerciais públicos, sempre com a fonte verificável ao lado." />
      {real.length === 0 ? (
        <EmptyState titulo="Nenhum contato ainda" desc="Os contatos encontrados pelo radar aparecem aqui. Você também pode adicionar manualmente abaixo." />
      ) : (
        <section className="grid gap-4 md:grid-cols-2">
          {real.map((p) => <ProspectCard key={p.id} prospect={p} />)}
        </section>
      )}
      <h2 className="mb-3 mt-8 text-lg font-bold text-white">Adicionar oportunidade manualmente</h2>
      <ManualProspectForm />
      <p className="mt-4 text-xs text-cyan-100/55">
        Regra do sistema: nada de dados pessoais privados nem listas compradas — só contato comercial divulgado publicamente.
      </p>
    </Shell>
  );
}

// Rota dinâmica (sessão + banco): sem prerender.
export const instant = false;
