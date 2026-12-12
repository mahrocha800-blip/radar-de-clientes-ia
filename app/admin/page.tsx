import { Shell, PageTitle } from "@/components/ui";
import { supabaseConfigured } from "@/lib/supabase/client";

export default function AdminPage() {
  const conectado = supabaseConfigured();
  const itens = [
    { nome: "Interface pública (Vercel)", estado: "Esta versão" },
    { nome: "Supabase Auth + banco com RLS", estado: conectado ? "Configurado" : "Próxima etapa" },
    { nome: "Pesquisa real + IA", estado: "Próxima etapa" },
    { nome: "Pagamentos / assinaturas", estado: "Não ativo (aguarda auditoria e autorização)" },
  ];
  return (
    <Shell>
      <PageTitle titulo="Administração" desc="Painel exclusivo do administrador. Estado real das integrações, sem simulação." />
      <section className="card p-5">
        <h2 className="mb-3 font-bold text-white">Integrações</h2>
        <ul className="divide-y divide-cyan-400/10 text-sm">
          {itens.map((i) => (
            <li key={i.nome} className="flex flex-wrap justify-between gap-2 py-3">
              <span className="font-semibold text-white">{i.nome}</span>
              <span className="text-cyan-100/75">{i.estado}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-cyan-100/55">
          O acesso administrativo real é controlado pela tabela radar_admin_roles com RLS
          (veja supabase/migrations). Nenhuma chave secreta fica no navegador.
        </p>
      </section>
    </Shell>
  );
}
