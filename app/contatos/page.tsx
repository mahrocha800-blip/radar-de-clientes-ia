import { Shell, PageTitle, DemoBadge } from "@/components/ui";
import { prospectsDemo } from "@/lib/demo";

export default function ContatosPage() {
  return (
    <Shell>
      <PageTitle titulo="Contatos comerciais" desc="Somente canais comerciais públicos, sempre com a fonte verificável ao lado." />
      <section className="grid gap-4 md:grid-cols-2">
        {prospectsDemo.map((p) => (
          <article key={p.nome} className="card p-5">
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-bold text-white">{p.nome}</h2>
              <DemoBadge />
            </div>
            <dl className="mt-3 space-y-1 text-sm">
              <div><dt className="inline font-semibold text-cyan-200">Canal: </dt><dd className="inline text-cyan-100/85">{p.canal}</dd></div>
              <div><dt className="inline font-semibold text-cyan-200">Fonte: </dt><dd className="inline text-cyan-100/85">{p.fonte}</dd></div>
              <div><dt className="inline font-semibold text-cyan-200">Cidade: </dt><dd className="inline text-cyan-100/85">{p.cidade}</dd></div>
            </dl>
          </article>
        ))}
      </section>
      <p className="mt-4 text-xs text-cyan-100/55">
        Regra do sistema: nada de dados pessoais privados nem listas compradas — só contato comercial divulgado publicamente.
      </p>
    </Shell>
  );
}
