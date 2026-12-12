import Link from "next/link";
import { Shell, PageTitle } from "@/components/ui";
import { PlanInterestButton } from "@/components/forms";
import { ensureProfile, getMySubscriptions, getPlans, getUser } from "@/lib/data";
import { brl, effectiveLimits } from "@/lib/types";


const EXTRAS: Record<string, string[]> = {
  gratuito: ["1 negócio cadastrado", "Qualificação 0–100 com fonte", "Mensagens com aprovação", "CRM completo"],
  pro: ["Tudo do Gratuito", "Mais varreduras e oportunidades", "Relatórios de prospecção"],
  premium: ["Tudo do Pro", "Volume alto de varreduras", "Prioridade no suporte"],
};

export default async function PlanosPage() {
  const { user } = await getUser();
  const profile = user ? await ensureProfile() : null;
  const plans = await getPlans();
  const subs = user ? await getMySubscriptions() : [];
  const pending = subs.find((s) => s.status === "pendente");

  const content = (
    <>
      <PageTitle
        titulo="Planos e assinaturas"
        desc="Preços e limites reais do sistema. A cobrança automática ainda não está ativa: você registra o interesse, paga combinando com a administradora e ela ativa o plano manualmente após confirmar o pagamento."
      />
      {pending && (
        <p className="mb-4 rounded-lg border border-cyan-300/40 bg-cyan-400/10 p-3 text-sm text-cyan-100">
          Interesse no plano <strong>{pending.plan_id}</strong> registrado em{" "}
          {new Date(pending.created_at).toLocaleDateString("pt-BR")} — aguardando pagamento e ativação manual.
        </p>
      )}
      <section className="grid gap-4 md:grid-cols-3">
        {plans.map((plan) => {
          const limits = effectiveLimits(plan);
          const current = profile?.plan === plan.id;
          return (
            <article key={plan.id} className="card flex flex-col p-6">
              <h2 className="text-lg font-extrabold text-white">
                {plan.name}
                {current && <span className="ml-2 rounded-full bg-cyan-400/20 px-2 py-0.5 text-xs font-bold text-cyan-200">seu plano</span>}
              </h2>
              <p className="mt-2 text-3xl font-extrabold text-cyan-300">
                {brl(plan.price_cents)}
                <span className="text-sm font-semibold text-cyan-100/60">/mês</span>
              </p>
              <ul className="mt-4 flex-1 space-y-2 text-sm text-cyan-100/85">
                <li>✓ {limits.search} varreduras por mês</li>
                <li>✓ Até {limits.prospect} oportunidades salvas</li>
                {(EXTRAS[plan.id] ?? []).map((item) => <li key={item}>✓ {item}</li>)}
              </ul>
              <div className="mt-6">
                {current ? (
                  <p className="text-center text-sm font-semibold text-cyan-200">Plano atual</p>
                ) : !user ? (
                  <Link href="/cadastro" className="btn-primary w-full">Começar</Link>
                ) : plan.id === "gratuito" ? (
                  <p className="text-center text-sm text-cyan-100/60">Disponível ao criar a conta</p>
                ) : (
                  <PlanInterestButton planId={plan.id} planName={plan.name} />
                )}
              </div>
            </article>
          );
        })}
      </section>
      <p className="mt-4 text-xs text-cyan-100/55">
        Nenhum pagamento é cobrado dentro do app nesta etapa. A ativação de plano pago é manual,
        feita pela administradora depois de confirmar o pagamento combinado fora do app.
      </p>
    </>
  );

  return user ? <Shell>{content}</Shell> : <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10">{content}</main>;
}

// Rota dinâmica (sessão + banco): sem prerender.
export const instant = false;
