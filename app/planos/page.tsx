import Link from "next/link";
import { Shell, PageTitle } from "@/components/ui";
import { planos } from "@/lib/demo";

export default function PlanosPage() {
  return (
    <Shell>
      <PageTitle titulo="Planos e assinaturas" desc="Escolha o tamanho do seu radar. Pagamentos ainda não estão ativos nesta etapa." />
      <section className="grid gap-4 md:grid-cols-3">
        {planos.map((plano) => (
          <article key={plano.nome} className="card flex flex-col p-6">
            <h2 className="text-lg font-extrabold text-white">{plano.nome}</h2>
            <p className="mt-2 text-3xl font-extrabold text-cyan-300">
              {plano.preco === 0 ? "R$ 0" : `R$ ${plano.preco.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`}
              <span className="text-sm font-semibold text-cyan-100/60">/mês</span>
            </p>
            <ul className="mt-4 flex-1 space-y-2 text-sm text-cyan-100/85">
              {plano.itens.map((item) => <li key={item}>✓ {item}</li>)}
            </ul>
            <Link href="/cadastro" className="btn-primary mt-6 w-full">Começar</Link>
          </article>
        ))}
      </section>
      <p className="mt-4 text-xs text-cyan-100/55">
        A cobrança só será ativada depois da auditoria final e da autorização da administradora.
      </p>
    </Shell>
  );
}
