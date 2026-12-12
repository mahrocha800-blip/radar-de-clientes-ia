import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Confirmação de e-mail do Supabase Auth (link enviado ao usuário).
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const supabase = await createClient();
  if (supabase && tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: type as "signup" | "email" | "recovery" | "invite" | "magiclink",
    });
    if (!error) return NextResponse.redirect(`${origin}/painel`);
  }
  return NextResponse.redirect(`${origin}/login?erro=confirmacao`);
}
