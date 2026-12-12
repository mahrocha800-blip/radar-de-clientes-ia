"use client";

import { useState } from "react";
import { Shell, PageTitle, DemoBadge, ScoreBar } from "@/components/ui";
import { prospectsDemo } from "@/lib/demo";

export default function RadarPage() {
  const [termo, setTermo] = useState("");
  const [rodou, setRodou] = useState(false);
  return (
    <Shell>
      <PageTitle titulo="Radar de Clientes" desc="Pesquisas comerciais em fontes públicas, com qualificação automática." />
      <form
        className="card flex flex-col gap-3 p-5 sm:flex-row"
        onSubmit={(e) => { e.preventDefault(); setRodou(true); }}
      >
        <input className="input flex-1" value={termo} onChange={(e) => setTermo(e.target.value)}
          placeholder="Ex.: pizzarias em Macaúbas-BA sem site" required />
        <button className="btn-primary">Rodar radar</button>
      </form>
      {rodou && (
        <p className="mt-4 rounded-lg border border-amber-300/40 bg-amber-400/10 p-3 text-sm text-amber-100">
          A pesquisa real (web + IA) é a próxima etapa e ainda não está conectada.
          Abaixo, o resultado de demonstração de como os achados vão aparecer.
        </p>
      )}
      <section className="mt-6 grid gap-4 md:grid-cols-2">
        {prospectsDemo.map((p) => (
          <article key={p.nome} className="card p-5">
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-bold text-white">{p.nome}</h2>
              <DemoBadge />
            </div>
            <p className="mt-1 text-xs text-cyan-100/60">{p.segmento} · {p.cidade}</p>
            <p className="mt-2 text-sm text-cyan-100/80">{p.motivo}</p>
            <div className="mt-3"><ScoreBar score={p.score} /></div>
          </article>
        ))}
      </section>
    </Shell>
  );
}
