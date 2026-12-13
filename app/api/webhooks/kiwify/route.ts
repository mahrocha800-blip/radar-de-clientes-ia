import { createClient } from "@supabase/supabase-js";
import { parseKiwifyEvent, verifyKiwifySignature } from "@/lib/kiwify";

// Webhook de pagamentos da Kiwify — Fase 4.
// URL cadastrada na Kiwify: https://radar-de-clientes-ia.vercel.app/api/webhooks/kiwify
// Valida a assinatura HMAC-SHA1 com KIWIFY_WEBHOOK_TOKEN (só servidor) e
// aplica o evento via RPC SECURITY DEFINER (sem service_role exposta).
// Pagamento aprovado libera o Premium; cancelamento/reembolso/chargeback
// suspende. Idempotente no banco (order_id + evento).

export async function POST(request: Request) {
  const token = process.env.KIWIFY_WEBHOOK_TOKEN;
  if (!token) {
    return Response.json(
      { ok: false, error: "webhook_nao_configurado" },
      { status: 503 }
    );
  }

  const rawBody = await request.text();
  const signature = new URL(request.url).searchParams.get("signature");
  if (!verifyKiwifySignature(rawBody, signature, token)) {
    return Response.json({ ok: false, error: "assinatura_invalida" }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return Response.json({ ok: false, error: "json_invalido" }, { status: 400 });
  }

  const event = parseKiwifyEvent(payload);
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    return Response.json({ ok: false, error: "banco_nao_configurado" }, { status: 503 });
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase.rpc("radar_apply_payment_event", {
    p_token: token,
    p_event_type: event.eventType,
    p_order_id: event.orderId,
    p_subscription_id: event.subscriptionId,
    p_email: event.email,
    p_product_name: event.productName,
    p_amount_cents: event.amountCents,
    p_order_status: event.orderStatus,
    p_payload: payload,
  });

  if (error) {
    // 500 faz a Kiwify reenviar depois (ex.: migration ainda não aplicada).
    console.error("kiwify webhook rpc error:", error.message);
    return Response.json({ ok: false, error: "falha_ao_aplicar" }, { status: 500 });
  }
  const result = data as { ok?: boolean; error?: string } | null;
  if (!result?.ok) {
    return Response.json({ ok: false, error: result?.error ?? "recusado" }, { status: 401 });
  }
  return Response.json(data);
}
