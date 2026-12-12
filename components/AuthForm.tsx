"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Telas de autenticação preparadas para o Supabase Auth.
// Enquanto o Supabase não estiver configurado, avisa honestamente
// em vez de simular um login que não existe.
export function AuthForm({ modo }: { modo: "login" | "cadastro" }) {
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [carregando, setCarregando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setAviso("");
    const supabase = createClient();
    if (!supabase) {
      setAviso("Autenticação indisponível no momento. Nenhuma conta foi criada.");
      return;
    }
    setCarregando(true);
    try {
      if (modo === "cadastro") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password: senha,
          options: { data: { display_name: nome } },
        });
        if (error) throw error;
        if (data.session) {
          router.push("/painel");
          router.refresh();
        } else {
          setAviso("Cadastro criado. Entre com seu e-mail e senha para começar.");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
        if (error) throw error;
        router.push("/painel");
        router.refresh();
      }
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível concluir. Tente de novo.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
      <div className="card p-6">
        <h1 className="text-2xl font-extrabold text-white">
          {modo === "cadastro" ? "Criar conta" : "Entrar"}
        </h1>
        <p className="mt-1 text-sm text-cyan-100/70">
          {modo === "cadastro"
            ? "Comece a encontrar compradores para o seu negócio."
            : "Acesse sua central de inteligência comercial."}
        </p>
        {(
          <p className="mt-4 rounded-lg border border-amber-300/40 bg-amber-400/10 p-3 text-xs text-amber-100">
            Login seguro conectado. Se você já tem conta em outro sistema da administradora com o mesmo e-mail, entre com a mesma senha.
          </p>
        )}
        <form onSubmit={enviar} className="mt-5 space-y-3">
          {modo === "cadastro" && (
            <input className="input" placeholder="Seu nome" value={nome} onChange={(e) => setNome(e.target.value)} required />
          )}
          <input className="input" type="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input className="input" type="password" placeholder="Senha (mínimo 8 caracteres)" value={senha} onChange={(e) => setSenha(e.target.value)} minLength={8} required />
          {erro && <p className="text-sm text-red-300">{erro}</p>}
          {aviso && <p className="text-sm text-cyan-200">{aviso}</p>}
          <button className="btn-primary w-full" disabled={carregando}>
            {carregando ? "Aguarde…" : modo === "cadastro" ? "Começar" : "Entrar"}
          </button>
        </form>
        <p className="mt-4 text-center text-sm text-cyan-100/70">
          {modo === "cadastro" ? (
            <>Já tem conta? <Link href="/login" className="font-bold text-cyan-300">Entrar</Link></>
          ) : (
            <>Ainda não tem conta? <Link href="/cadastro" className="font-bold text-cyan-300">Criar conta</Link></>
          )}
        </p>
      </div>
    </main>
  );
}
