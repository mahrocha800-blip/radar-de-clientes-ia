import { createHmac, timingSafeEqual } from "crypto";

// Webhook da Kiwify (docs.kiwify.com.br/api-reference/webhooks/receiving):
// POST JSON + query ?signature=<HMAC-SHA1 hex do corpo cru, chave = token
// cadastrado no webhook>. O token nunca é enviado na requisição.

export function verifyKiwifySignature(
  rawBody: string,
  signature: string | null,
  token: string | undefined
): boolean {
  if (!token || !signature) return false;
  const expected = createHmac("sha1", token).update(rawBody, "utf8").digest("hex");
  const received = signature.toLowerCase();
  if (received.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(received), Buffer.from(expected));
}

export interface KiwifyEvent {
  eventType: string;
  orderId: string | null;
  subscriptionId: string | null;
  email: string | null;
  productName: string | null;
  amountCents: number | null;
  orderStatus: string | null;
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}
function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null;
}
function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
}

// Extração defensiva: os campos documentados primeiro, alternativas depois.
export function parseKiwifyEvent(payload: unknown): KiwifyEvent {
  const p = obj(payload);
  const customer = obj(p.Customer ?? p.customer);
  const product = obj(p.Product ?? p.product);
  const commissions = obj(p.Commissions ?? p.commissions);
  const subscription = obj(p.Subscription ?? p.subscription);
  return {
    eventType: str(p.webhook_event_type) ?? "desconhecido",
    orderId: str(p.order_id),
    subscriptionId: str(p.subscription_id) ?? str(subscription.id),
    email: (str(customer.email) ?? str(p.email))?.toLowerCase() ?? null,
    productName: str(product.product_name) ?? str(product.name) ?? str(p.product_name),
    amountCents:
      num(commissions.charge_amount) ?? num(p.charge_amount) ?? num(commissions.amount),
    orderStatus: str(p.order_status),
  };
}
