import Link from "next/link";
import { modulos } from "@/lib/demo";
import { CHANNEL_LABEL, STATUS_LABEL, brl, type Prospect } from "@/lib/types";
import { DeleteProspectButton, StatusSelect } from "@/components/forms";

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

export function EmptyState({ titulo, desc }: { titulo: string; desc: string }) {
  return (
    <div className="card p-6 text-center">
      <p className="font-bold text-white">{titulo}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-cyan-100/70">{desc}</p>
    </div>
  );
}

// Cartão de oportunidade real (dado do usuário, com fonte verificável).
export function ProspectCard({ prospect, children }: { prospect: Prospect; children?: React.ReactNode }) {
  const p = prospect;
  return (
    <article className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-bold text-white">{p.name}</h2>
          <p className="text-xs text-cyan-100/60">
            {[p.segment, p.city].filter(Boolean).join(" · ") || "Fonte pública"}
            {" · "}{STATUS_LABEL[p.status]}
            {p.value_cents > 0 ? ` · ${brl(p.value_cents)}` : ""}
          </p>
        </div>
        <ScoreBar score={p.score} />
      </div>
      {p.signals && <p className="mt-2 text-sm text-cyan-100/80">{p.signals}</p>}
      <dl className="mt-3 space-y-1 text-sm">
        <div>
          <dt className="inline font-semibold text-cyan-200">Canal: </dt>
          <dd className="inline text-cyan-100/85">{CHANNEL_LABEL[p.channel ?? "outro"] ?? p.channel}</dd>
        </div>
        {p.contact && (
          <div>
            <dt className="inline font-semibold text-cyan-200">Contato público: </dt>
            <dd className="inline break-all text-cyan-100/85">
              {p.contact.startsWith("http") ? (
                <a href={p.contact} target="_blank" rel="noreferrer" className="text-cyan-300 underline">{p.contact}</a>
              ) : p.contact}
            </dd>
          </div>
        )}
        {p.source_url && (
          <div>
            <dt className="inline font-semibold text-cyan-200">Fonte: </dt>
            <dd className="inline break-all text-cyan-100/85">
              <a href={p.source_url} target="_blank" rel="noreferrer" className="text-cyan-300 underline">
                {p.source_label ?? p.source_url}
              </a>
            </dd>
          </div>
        )}
      </dl>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <StatusSelect prospect={p} />
        <Link href={`/mensagens?prospect=${p.id}`} className="text-xs font-semibold text-cyan-300 hover:text-cyan-200">
          Mensagem
        </Link>
        <Link href={`/crm?prospect=${p.id}`} className="text-xs font-semibold text-cyan-300 hover:text-cyan-200">
          Conversas
        </Link>
        <DeleteProspectButton prospect={p} />
      </div>
      {children}
    </article>
  );
}
