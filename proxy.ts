import { updateSession } from "@/lib/supabase/middleware";
import { supabaseConfigured } from "@/lib/supabase/client";
import { NextResponse, type NextRequest } from "next/server";

// Next.js 16: "middleware" foi renomeado para "proxy".
// Com Supabase configurado: rotas internas exigem sessão; login/cadastro
// com sessão vão para o painel. Sem Supabase, nada é bloqueado (fundação).
const PROTECTED = [
  "/painel", "/negocio", "/radar", "/qualificacao", "/contatos",
  "/mensagens", "/crm", "/relatorios", "/admin",
];
const AUTH_ROUTES = ["/login", "/cadastro"];

export async function proxy(request: NextRequest) {
  const { response, user } = await updateSession(request);
  if (!supabaseConfigured()) return response;

  const pathname = request.nextUrl.pathname;
  const isProtected = PROTECTED.some(
    (r) => pathname === r || pathname.startsWith(`${r}/`)
  );
  let redirectTo: string | null = null;
  if (!user && isProtected) redirectTo = "/login";
  if (user && AUTH_ROUTES.includes(pathname)) redirectTo = "/painel";

  if (redirectTo) {
    const redirectResponse = NextResponse.redirect(new URL(redirectTo, request.url));
    response.headers.getSetCookie().forEach((cookie) => {
      redirectResponse.headers.append("set-cookie", cookie);
    });
    return redirectResponse;
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
