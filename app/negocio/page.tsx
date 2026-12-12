"use client";

import { useState } from "react";
import { Shell, PageTitle } from "@/components/ui";
import { supabaseConfigured } from "@/lib/supabase/client";

export default function NegocioPage() {
  const [salvo, setSalvo] = useState(false);
  return (
    <Shell>
      <PageTitle titulo="Meu negócio" desc="Cadastre o que você vende para o radar procurar o comprador certo." />
      <form
        className="card grid gap-4 p-5 sm:grid-cols-2"
        onSubmit={(e) => { e.preventDefault(); setSalvo(true); }}
      >
        <label className="text-sm">Nome do negócio<input className="input mt-1" required placeholder="Ex.: Mah Rocha — Sites e soluções com IA" /></label>
        <label className="text-sm">Cidade / região de atendimento<input className="input mt-1" placeholder="Ex.: Macaúbas-BA e online" /></label>
        <label className="text-sm sm:col-span-2">Produtos e serviços<textarea className="input mt-1" rows={3} placeholder="Um por linha: nome — descrição curta" /></label>
        <label className="text-sm">Preço a partir de (R$)<input className="input mt-1" type="number" min="0" step="0.01" placeholder="250" /></label>
        <label className="text-sm">Público-alvo<input className="input mt-1" placeholder="Ex.: MEIs e pequenos negócios" /></label>
        <div className="sm:col-span-2">
          <button className="btn-primary">Salvar negócio</button>
          {salvo && (
            <p className="mt-3 text-sm text-cyan-200">
              {supabaseConfigured()
                ? "Pronto para salvar no Supabase (tabela radar_businesses)."
                : "Estrutura pronta. O salvamento no banco entra quando o Supabase for conectado — nada foi gravado ainda."}
            </p>
          )}
        </div>
      </form>
    </Shell>
  );
}
