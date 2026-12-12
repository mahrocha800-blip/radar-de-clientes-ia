// Geração de mensagem de abordagem personalizada.
// Com chave de IA no servidor (Gemini/Groq), gera com IA; sem chave,
// usa modelo estruturado com os dados reais da oportunidade e do negócio.
// Nunca envia nada: a mensagem só sai após revisão e aprovação do usuário.

export type MessageContext = {
  prospectName: string;
  segment: string | null;
  city: string | null;
  signals: string | null;
  channel: string | null;
  businessName: string | null;
  productName: string | null;
  productDescription: string | null;
  priceCents: number | null;
  audience: string | null;
};

function templateMessage(ctx: MessageContext): string {
  const preco =
    ctx.priceCents && ctx.priceCents > 0
      ? `, a partir de R$ ${(ctx.priceCents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
      : "";
  const oferta = ctx.productName
    ? `${ctx.productName}${ctx.productDescription ? ` (${ctx.productDescription})` : ""}`
    : "uma solução para vender mais";
  const cidade = ctx.city ? ` aí em ${ctx.city}` : "";
  return (
    `Olá, equipe da ${ctx.prospectName}! Vi vocês divulgando o trabalho${cidade} ` +
    `e pensei em como ${oferta} pode ajudar nas vendas de vocês${preco}. ` +
    `Posso te mostrar como ficaria, sem compromisso?`
  );
}

export async function generateMessage(
  ctx: MessageContext
): Promise<{ message: string; usedAi: boolean }> {
  const gemini = process.env.GEMINI_API_KEY;
  const groq = process.env.GROQ_API_KEY;
  if (!gemini && !groq) return { message: templateMessage(ctx), usedAi: false };

  const prompt = `Escreva uma mensagem curta de abordagem comercial em português brasileiro, cordial e sem pressão, para WhatsApp/Instagram.
Quem vende: ${ctx.businessName ?? "profissional autônomo"}${ctx.audience ? `, atende ${ctx.audience}` : ""}.
Oferta: ${ctx.productName ?? "serviço"}${ctx.productDescription ? ` — ${ctx.productDescription}` : ""}${ctx.priceCents ? `, a partir de R$ ${(ctx.priceCents / 100).toFixed(2)}` : ""}.
Cliente potencial: ${ctx.prospectName}${ctx.segment ? ` (${ctx.segment})` : ""}${ctx.city ? `, ${ctx.city}` : ""}. Sinais observados em fonte pública: ${ctx.signals ?? "nenhum"}.
Regras: máximo 4 frases; não prometa resultado garantido; não invente fato sobre o cliente; termine com uma pergunta simples. Responda só a mensagem.`;

  try {
    let text = "";
    if (gemini) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${gemini}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
          signal: AbortSignal.timeout(40000),
        }
      );
      if (!res.ok) return { message: templateMessage(ctx), usedAi: false };
      const json = await res.json();
      text = json?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    } else if (groq) {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${groq}` },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.6,
        }),
        signal: AbortSignal.timeout(40000),
      });
      if (!res.ok) return { message: templateMessage(ctx), usedAi: false };
      const json = await res.json();
      text = json?.choices?.[0]?.message?.content ?? "";
    }
    const clean = text.trim().replace(/^["“]|["”]$/g, "");
    if (clean.length < 20) return { message: templateMessage(ctx), usedAi: false };
    return { message: clean.slice(0, 1000), usedAi: true };
  } catch {
    return { message: templateMessage(ctx), usedAi: false };
  }
}
