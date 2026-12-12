"use client";

import { useState } from "react";
import { Shell, PageTitle } from "@/components/ui";

// Gerador de mensagens: nesta etapa usa modelo personalizável.
// A geração com IA entra na próxima etapa. Nenhum envio automático:
// a mensagem só sai depois da aprovação do usuário.
export default function MensagensPage() {
  const [negocio, setNegocio] = useState("");
  const [produto, setProduto] = useState("");
  const [preco, setPreco] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [aprovada, setAprovada] = useState(false);

  function gerar(e: React.FormEvent) {
    e.preventDefault();
    setAprovada(false);
    setMensagem(
      `Olá, equipe da ${negocio || "[negócio]"}! Vi vocês divulgando pelo Instagram e pensei em como ${produto || "[seu produto/serviço]"} pode ajudar nas vendas de vocês${preco ? `, a partir de R$ ${preco}` : ""}. Posso te mostrar como ficaria, sem compromisso?`
    );
  }

  return (
    <Shell>
      <PageTitle titulo="Gerador de mensagens" desc="Abordagem personalizada e curta. Você revisa e aprova antes de qualquer envio." />
      <form onSubmit={gerar} className="card grid gap-4 p-5 sm:grid-cols-3">
        <label className="text-sm">Negócio do cliente<input className="input mt-1" value={negocio} onChange={(e) => setNegocio(e.target.value)} required /></label>
        <label className="text-sm">O que você vende<input className="input mt-1" value={produto} onChange={(e) => setProduto(e.target.value)} required placeholder="Ex.: um site com cardápio e WhatsApp" /></label>
        <label className="text-sm">Preço a partir de (R$)<input className="input mt-1" value={preco} onChange={(e) => setPreco(e.target.value)} placeholder="250" /></label>
        <div className="sm:col-span-3"><button className="btn-primary">Gerar mensagem</button></div>
      </form>
      {mensagem && (
        <section className="card mt-6 p-5">
          <h2 className="font-bold text-white">Mensagem pronta para revisão</h2>
          <textarea className="input mt-3" rows={4} value={mensagem} onChange={(e) => setMensagem(e.target.value)} />
          <div className="mt-4 flex flex-wrap gap-3">
            <button className="btn-primary" onClick={() => setAprovada(true)}>Aprovar mensagem</button>
            <button className="btn-ghost" onClick={() => navigator.clipboard?.writeText(mensagem)}>Copiar</button>
          </div>
          {aprovada && (
            <p className="mt-3 text-sm text-cyan-200">
              Aprovada. O envio é feito por você no canal do cliente — o sistema nunca dispara sozinho.
            </p>
          )}
        </section>
      )}
    </Shell>
  );
}
