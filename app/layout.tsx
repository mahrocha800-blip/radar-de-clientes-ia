import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "RADAR DE CLIENTES IA — Central de inteligência comercial",
  description:
    "Encontre compradores potenciais para seus produtos e serviços: radar de pesquisas, qualificação 0–100, contatos com fonte verificável, mensagens personalizadas e CRM.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="border-b border-cyan-400/15 bg-navy-950/70 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
            <Link href="/" className="flex items-center gap-2 font-extrabold tracking-wide text-white">
              <span aria-hidden className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-blue-600 to-cyan-400 text-navy-950">◎</span>
              RADAR DE CLIENTES <span className="text-cyan-300">IA</span>
            </Link>
            <nav className="flex items-center gap-2 text-sm">
              <Link href="/planos" className="hidden px-2 font-semibold text-cyan-100/80 hover:text-white sm:block">Planos</Link>
              <Link href="/login" className="btn-ghost !px-3 !py-1.5">Entrar</Link>
              <Link href="/cadastro" className="btn-primary !px-3 !py-1.5">Começar</Link>
            </nav>
          </div>
        </header>
        {children}
        <footer className="border-t border-cyan-400/10 py-5 text-center text-xs text-cyan-100/50">
          RADAR DE CLIENTES IA — prospecção com fontes públicas, sem spam e sem envio automático sem aprovação.
        </footer>
      </body>
    </html>
  );
}
