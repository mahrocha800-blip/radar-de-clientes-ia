import Link from "next/link";
import { modulos } from "@/lib/demo";

export function DemoBadge() {
  return (
    <span className="inline-block rounded-full border border-amber-300/50 bg-amber-400/10 px-2 py-0.5 text-[11px] font-bold tracking-wide text-amber-200">
      DEMONSTRAÇÃO
    </span>
  );
}

export function PageTitle({ titulo, desc }: { titulo: string; desc: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">{titulo}</h1>
      <p className="mt-1 text-sm text-cyan-100/70">{desc}</p>
    </div>
  );
}

export function ScoreBar({ score }: { score: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-24 overflow-hidden rounded-full bg-cyan-950">
        <div
          className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-300"
          style={{ width: `${score}%` }}
        />
      </div>
      <span className="font-mono text-sm font-bold text-cyan-200">{score}/100</span>
    </div>
  );
}

// Casca das telas internas: navegação lateral no computador,
// barra rolável no celular.
export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 lg:flex-row">
      <aside className="lg:w-60 lg:shrink-0">
        <nav className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
          {modulos.map((m) => (
            <Link
              key={m.href}
              href={m.href}
              className="whitespace-nowrap rounded-lg border border-cyan-400/15 bg-navy-900/60 px-3 py-2 text-sm font-semibold text-cyan-100/85 hover:border-cyan-300/50 hover:text-white lg:whitespace-normal"
            >
              {m.titulo}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
