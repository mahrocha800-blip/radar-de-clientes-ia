"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  addConversation, addProduct, addProspectManual, adminActivatePlan,
  confirmMessageSent, deleteProduct, deleteProspect, generateProspectMessage,
  registerPlanInterest, saveBusiness, saveProspectMessage, updateProspectStatus,
} from "@/app/actions";
import { STATUS_LABEL, type Business, type PlanId, type Product, type Prospect, type ProspectStatus } from "@/lib/types";

type Result = { ok?: boolean; error?: string };

function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState("");
  const [erro, setErro] = useState("");
  function run(fn: () => Promise<Result>, successMsg: string) {
    setMsg(""); setErro("");
    start(async () => {
      const r = await fn();
      if (r.error) setErro(r.error);
      else { setMsg(successMsg); router.refresh(); }
    });
  }
  return { pending, msg, erro, run, setMsg, setErro };
}

function Feedback({ msg, erro }: { msg: string; erro: string }) {
  return (
    <>
      {msg && <p className="mt-3 text-sm text-cyan-200">{msg}</p>}
      {erro && <p className="mt-3 text-sm text-red-300">{erro}</p>}
    </>
  );
}

export function BusinessForm({ business }: { business: Business | null }) {
  const { pending, msg, erro, run } = useAction();
  return (
    <form
      className="card grid gap-4 p-5 sm:grid-cols-2"
      onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); run(() => saveBusiness(fd), "Negócio salvo no banco. ✓"); }}
    >
      <label className="text-sm">Nome do negócio
        <input name="name" className="input mt-1" required defaultValue={business?.name ?? ""} placeholder="Ex.: Mah Rocha — Sites e soluções com IA" />
      </label>
      <label className="text-sm">Cidade / região de atendimento
        <input name="city" className="input mt-1" defaultValue={business?.city ?? ""} placeholder="Ex.: Macaúbas-BA e online" />
      </label>
      <label className="text-sm sm:col-span-2">Público-alvo
        <input name="audience" className="input mt-1" defaultValue={business?.audience ?? ""} placeholder="Ex.: MEIs e pequenos negócios da Bahia" />
      </label>
      <div className="sm:col-span-2">
        <button className="btn-primary" disabled={pending}>{pending ? "Salvando…" : "Salvar negócio"}</button>
        <Feedback msg={msg} erro={erro} />
      </div>
    </form>
  );
}

export function ProductForm() {
  const { pending, msg, erro, run } = useAction();
  return (
    <form
      className="card grid gap-4 p-5 sm:grid-cols-3"
      onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); const form = e.currentTarget; run(async () => { const r = await addProduct(fd); if (!r.error) form.reset(); return r; }, "Produto/serviço salvo. ✓"); }}
    >
      <label className="text-sm">Produto ou serviço
        <input name="name" className="input mt-1" required placeholder="Ex.: Site para pequenos negócios" />
      </label>
      <label className="text-sm">Descrição curta
        <input name="description" className="input mt-1" placeholder="Ex.: cardápio, endereço e pedidos no WhatsApp" />
      </label>
      <label className="text-sm">Preço a partir de (R$)
        <input name="price" className="input mt-1" type="number" min="0" step="0.01" placeholder="250" />
      </label>
      <div className="sm:col-span-3">
        <button className="btn-primary" disabled={pending}>{pending ? "Salvando…" : "Adicionar"}</button>
        <Feedback msg={msg} erro={erro} />
      </div>
    </form>
  );
}

export function DeleteProductButton({ product }: { product: Product }) {
  const { pending, run } = useAction();
  return (
    <button
      className="text-xs font-semibold text-red-300 hover:text-red-200"
      disabled={pending}
      onClick={() => { if (confirm(`Excluir "${product.name}"?`)) run(() => deleteProduct(product.id), ""); }}
    >
      Excluir
    </button>
  );
}

export function RadarSearchForm({ usageText }: { usageText: string }) {
  const router = useRouter();
  const [termo, setTermo] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [erro, setErro] = useState("");

  async function rodar(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setMsg(""); setErro("");
    try {
      const res = await fetch("/api/radar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: termo }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "A varredura falhou.");
      setMsg(
        `Varredura concluída: ${data.saved} oportunidade(s) nova(s) salva(s)` +
        (data.duplicatesSkipped ? `, ${data.duplicatesSkipped} repetida(s) ignorada(s)` : "") +
        (data.relatedCount ? `. Atenção: ${data.relatedCount} é/são de categoria próxima da pedida (rotulada na oportunidade)` : "") +
        (data.noContactCount ? `; ${data.noContactCount} sem contato público na fonte` : "") +
        `. Uso: ${data.usage.searchesThisMonth}/${data.usage.searchLimit} varreduras no mês.`
      );
      router.refresh();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "A varredura falhou. Tente de novo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card p-5">
      <form onSubmit={rodar} className="flex flex-col gap-3 sm:flex-row">
        <input className="input flex-1" value={termo} onChange={(e) => setTermo(e.target.value)}
          placeholder="Ex.: pizzarias em Macaúbas-BA sem site" required />
        <button className="btn-primary" disabled={loading}>
          {loading ? "Pesquisando fontes públicas…" : "Rodar radar"}
        </button>
      </form>
      <p className="mt-3 text-xs text-cyan-100/55">{usageText}</p>
      <Feedback msg={msg} erro={erro} />
    </div>
  );
}

export function StatusSelect({ prospect }: { prospect: Prospect }) {
  const { pending, run } = useAction();
  return (
    <select
      className="input !w-auto !px-2 !py-1 text-xs"
      value={prospect.status}
      disabled={pending}
      onChange={(e) => run(() => updateProspectStatus(prospect.id, e.target.value as ProspectStatus), "")}
      aria-label={`Status de ${prospect.name}`}
    >
      {(Object.keys(STATUS_LABEL) as ProspectStatus[]).map((s) => (
        <option key={s} value={s} className="bg-navy-950">{STATUS_LABEL[s]}</option>
      ))}
    </select>
  );
}

export function DeleteProspectButton({ prospect }: { prospect: Prospect }) {
  const { pending, run } = useAction();
  return (
    <button
      className="text-xs font-semibold text-red-300 hover:text-red-200"
      disabled={pending}
      onClick={() => { if (confirm(`Excluir a oportunidade "${prospect.name}" e suas conversas?`)) run(() => deleteProspect(prospect.id), ""); }}
    >
      Excluir
    </button>
  );
}

export function ManualProspectForm() {
  const { pending, msg, erro, run } = useAction();
  return (
    <form
      className="card grid gap-4 p-5 sm:grid-cols-3"
      onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); const form = e.currentTarget; run(async () => { const r = await addProspectManual(fd); if (!r.error) form.reset(); return r; }, "Oportunidade salva. ✓"); }}
    >
      <label className="text-sm">Nome do negócio<input name="name" className="input mt-1" required /></label>
      <label className="text-sm">Segmento<input name="segment" className="input mt-1" placeholder="Ex.: Alimentação" /></label>
      <label className="text-sm">Cidade<input name="city" className="input mt-1" placeholder="Ex.: Macaúbas-BA" /></label>
      <label className="text-sm">Canal
        <select name="channel" className="input mt-1" defaultValue="instagram">
          <option value="instagram" className="bg-navy-950">Instagram comercial</option>
          <option value="whatsapp" className="bg-navy-950">WhatsApp comercial</option>
          <option value="email" className="bg-navy-950">E-mail comercial</option>
          <option value="plataforma" className="bg-navy-950">Plataforma</option>
          <option value="presencial" className="bg-navy-950">Presencial</option>
          <option value="outro" className="bg-navy-950">Outro canal público</option>
        </select>
      </label>
      <label className="text-sm">Contato público<input name="contact" className="input mt-1" placeholder="@perfil, telefone comercial…" /></label>
      <label className="text-sm">Valor estimado (R$)<input name="value" className="input mt-1" type="number" min="0" step="0.01" placeholder="250" /></label>
      <div className="sm:col-span-3">
        <button className="btn-primary" disabled={pending}>{pending ? "Salvando…" : "Adicionar oportunidade"}</button>
        <Feedback msg={msg} erro={erro} />
      </div>
    </form>
  );
}

export function MessageStudio({ prospect }: { prospect: Prospect }) {
  const { pending, msg, erro, run, setMsg, setErro } = useAction();
  const [texto, setTexto] = useState(prospect.message ?? "");
  const [copiado, setCopiado] = useState(false);

  async function gerar() {
    setMsg(""); setErro("");
    const r = await generateProspectMessage(prospect.id);
    if (r.error) setErro(r.error);
    else if (r.message) {
      setTexto(r.message);
      setMsg(r.usedAi ? "Mensagem gerada com IA. Revise antes de enviar." : "Mensagem gerada pelo modelo estruturado. Revise antes de enviar.");
    }
  }

  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        <button className="btn-ghost !px-3 !py-1.5 text-sm" disabled={pending} onClick={() => run(async () => { await gerar(); return { ok: true }; }, "")}>
          {texto ? "Gerar outra mensagem" : "Gerar mensagem"}
        </button>
        {texto && (
          <>
            <button className="btn-ghost !px-3 !py-1.5 text-sm" onClick={async () => { await navigator.clipboard?.writeText(texto); setCopiado(true); }}>
              {copiado ? "Copiada ✓" : "Copiar"}
            </button>
            <button className="btn-ghost !px-3 !py-1.5 text-sm" disabled={pending}
              onClick={() => run(() => saveProspectMessage(prospect.id, texto), "Mensagem salva. ✓")}>
              Salvar edição
            </button>
          </>
        )}
      </div>
      {texto && (
        <>
          <textarea className="input mt-3" rows={4} value={texto} onChange={(e) => setTexto(e.target.value)} />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button className="btn-primary !px-3 !py-1.5 text-sm" disabled={pending}
              onClick={() => {
                if (confirm("Você já enviou esta mensagem pelo canal do cliente? Só confirme depois de enviar — o registro entra no CRM como enviada."))
                  run(() => confirmMessageSent(prospect.id, texto), "Registrado no CRM como enviada. ✓");
              }}>
              Já enviei — registrar no CRM
            </button>
            <span className="text-xs text-cyan-100/55">O envio é feito por você. O sistema nunca dispara sozinho.</span>
          </div>
        </>
      )}
      <Feedback msg={msg} erro={erro} />
    </div>
  );
}

export function ConversationForm({ prospectId }: { prospectId: string }) {
  const { pending, msg, erro, run } = useAction();
  return (
    <form
      className="mt-4 grid gap-3 sm:grid-cols-[160px_1fr_auto]"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const form = e.currentTarget;
        run(async () => {
          const r = await addConversation(
            prospectId,
            String(fd.get("direction")) as "enviada" | "recebida" | "nota",
            String(fd.get("body") ?? "")
          );
          if (!r.error) form.reset();
          return r;
        }, "Registro salvo no CRM. ✓");
      }}
    >
      <select name="direction" className="input" defaultValue="nota" aria-label="Tipo de registro">
        <option value="nota" className="bg-navy-950">Nota</option>
        <option value="recebida" className="bg-navy-950">Resposta recebida</option>
        <option value="enviada" className="bg-navy-950">Mensagem enviada</option>
      </select>
      <input name="body" className="input" required placeholder="Ex.: respondeu pedindo o preço do site" />
      <button className="btn-primary" disabled={pending}>{pending ? "Salvando…" : "Registrar"}</button>
      <div className="sm:col-span-3"><Feedback msg={msg} erro={erro} /></div>
    </form>
  );
}

export function PlanInterestButton({ planId, planName }: { planId: PlanId; planName: string }) {
  const { pending, msg, erro, run } = useAction();
  return (
    <div>
      <button className="btn-primary w-full" disabled={pending}
        onClick={() => run(() => registerPlanInterest(planId), `Interesse no plano ${planName} registrado. A administradora ativa após confirmar o pagamento.`)}>
        {pending ? "Registrando…" : `Quero o ${planName}`}
      </button>
      <Feedback msg={msg} erro={erro} />
    </div>
  );
}

export function AdminActivateButton({ subscriptionId }: { subscriptionId: string }) {
  const { pending, msg, erro, run } = useAction();
  return (
    <span>
      <button className="btn-ghost !px-3 !py-1 text-xs" disabled={pending}
        onClick={() => { if (confirm("Confirmou o pagamento fora do app? Ativar este plano agora?")) run(() => adminActivatePlan(subscriptionId), "Plano ativado. ✓"); }}>
        Ativar após pagamento
      </button>
      <Feedback msg={msg} erro={erro} />
    </span>
  );
}
