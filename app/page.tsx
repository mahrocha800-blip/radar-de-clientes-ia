import Link from "next/link";
import { modulos } from "@/lib/demo";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-14">
      <section className="mx-auto max-w-3xl text-center">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-cyan-300">
          Central de inteligência comercial
        </p>
        <h1 className="mt-4 text-4xl font-extrabold leading-tight text-white sm:text-5xl">
          Encontre compradores para o que você vende
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base text-cyan-100/75">
          O RADAR DE CLIENTES IA pesquisa compradores potenciais em fontes
          públicas, qualifica cada oportunidade de 0 a 100, mostra o canal de
          contato com fonte verificável e prepara a mensagem de abordagem —
          você aprova antes de qualquer envio.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/cadastro" className="btn-primary text-base">Começar</Link>
          <Link href="/planos" className="btn-ghost text-base">Ver planos</Link>
        </div>
        <p className="mt-4 text-xs text-cyan-100/50">
          Para profissionais, MEIs, pequenas empresas e empresas maiores. Sem spam, sem disparo automático.
        </p>
        <p className="mx-auto mt-2 max-w-2xl text-xs text-cyan-100/45">
          Hoje a pesquisa roda em fontes públicas com extração e qualificação
          estruturadas, sempre conferidas na fonte. A IA generativa
          (Gemini/Groq) já está integrada no código e entra automaticamente
          quando a chave do servidor for configurada — sem promessa de IA
          ativa onde ela ainda não roda.
        </p>
      </section>

      <section className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {modulos.slice(1, 10).map((m) => (
          <Link key={m.href} href={m.href} className="card p-5 transition hover:border-cyan-300/60">
            <h2 className="font-bold text-white">{m.titulo}</h2>
            <p className="mt-1 text-sm text-cyan-100/70">{m.desc}</p>
          </Link>
        ))}
      </section>
    </main>
  );
}
