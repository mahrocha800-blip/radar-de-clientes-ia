// Pesquisa real em fontes públicas (server-side, gratuita, sem chave).
// Motores gratuitos em cadeia (Brave, Bing, DuckDuckGo Lite — alguns
// bloqueiam IP de datacenter). Extração estruturada a partir
// dos resultados: nome, canal, contato e fonte vêm do próprio resultado;
// telefone e avaliação só são aceitos se constarem no texto da fonte.
// Se GEMINI_API_KEY ou GROQ_API_KEY estiverem configuradas no servidor
// (variáveis da Vercel, nunca no frontend), a IA ajuda a extrair e
// qualificar — e tudo continua conferido contra o texto da fonte.

export type RawResult = { title: string; url: string; snippet: string };

export type FoundProspect = {
  name: string;
  segment: string | null;
  city: string | null;
  channel: string;
  contact: string | null;
  source_label: string;
  source_url: string;
  score: number;
  signals: string;
};

const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36";

function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
}

function stripTags(s: string): string {
  return decodeEntities(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

async function fetchHtml(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "pt-BR,pt;q=0.9" },
    signal: AbortSignal.timeout(20000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

function parseBrave(html: string): RawResult[] {
  const results: RawResult[] = [];
  const titleRe = /search-snippet-title[^"]*" title="([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = titleRe.exec(html)) !== null) {
    // Link do resultado: o <a href> mais próximo antes do título.
    const before = html.slice(Math.max(0, m.index - 4000), m.index);
    const anchors = [...before.matchAll(/<a[^>]+href="(https?:\/\/[^"]+)"/g)];
    const url = anchors.length ? decodeEntities(anchors[anchors.length - 1][1]) : "";
    if (!url || url.includes("search.brave.com")) continue;
    // Trecho: primeiro generic-snippet depois do título.
    const after = html.slice(m.index, m.index + 4000);
    const sn = after.match(/generic-snippet[\s\S]*?<div class="content[^"]*">([\s\S]*?)<\/div>/);
    results.push({
      title: stripTags(decodeEntities(m[1])),
      url,
      snippet: sn ? stripTags(sn[1]) : "",
    });
  }
  return results;
}

function parseBing(html: string): RawResult[] {
  const results: RawResult[] = [];
  for (const block of html.match(/<li class="b_algo"[\s\S]*?<\/li>/g) ?? []) {
    const m = block.match(/<h2[^>]*><a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!m) continue;
    let href = decodeEntities(m[1]);
    const u = href.match(/[?&]u=a1([^&]+)/);
    if (u) {
      try {
        const raw = u[1].replace(/-/g, "+").replace(/_/g, "/");
        href = Buffer.from(raw + "=".repeat((4 - (raw.length % 4)) % 4), "base64").toString("utf8");
      } catch { /* mantém o href original */ }
    }
    const sn = block.match(/<p class="b_lineclamp[^"]*"[^>]*>([\s\S]*?)<\/p>/)
      ?? block.match(/<div class="b_caption"><p[^>]*>([\s\S]*?)<\/p>/);
    results.push({ title: stripTags(m[2]), url: href, snippet: sn ? stripTags(sn[1]) : "" });
  }
  return results;
}

function parseDdgLite(html: string): RawResult[] {
  const links = [...html.matchAll(/<a[^>]+href="([^"]+)"[^>]*class='result-link'[^>]*>([\s\S]*?)<\/a>/g)];
  const snippets = [...html.matchAll(/class='result-snippet'[^>]*>([\s\S]*?)<\/td>/g)];
  const results: RawResult[] = [];
  links.forEach((m, i) => {
    let href = decodeEntities(m[1]);
    const uddg = href.match(/[?&]uddg=([^&]+)/);
    if (uddg) href = decodeURIComponent(uddg[1]);
    if (href.startsWith("//")) href = "https:" + href;
    const title = stripTags(m[2]);
    const snippet = snippets[i] ? stripTags(snippets[i][1]) : "";
    if (title && href.startsWith("http")) results.push({ title, url: href, snippet });
  });
  return results;
}

// Cadeia de motores gratuitos: alguns bloqueiam IPs de datacenter
// (ex.: DuckDuckGo na Vercel), então tentamos Brave -> Bing -> DDG Lite
// e usamos o primeiro que retornar resultados de verdade.
export async function webSearch(query: string): Promise<RawResult[]> {
  const engines: { url: string; parse: (h: string) => RawResult[] }[] = [
    {
      url: `https://search.brave.com/search?q=${encodeURIComponent(query)}&country=br&source=web`,
      parse: parseBrave,
    },
    {
      url: `https://www.bing.com/search?q=${encodeURIComponent(query)}&cc=BR&setlang=pt-BR`,
      parse: parseBing,
    },
    {
      url: `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(query)}&kl=br-pt`,
      parse: parseDdgLite,
    },
  ];
  // Junta os motores que responderem (cada um enxerga fontes diferentes)
  // e deduplica por URL. Motor bloqueado é ignorado sem derrubar a busca.
  const settled = await Promise.allSettled(
    engines.map(async (engine) =>
      engine.parse(await fetchHtml(engine.url))
        .filter((r) => r.title.length >= 3 && r.url.startsWith("http"))
    )
  );
  const merged: RawResult[] = [];
  const seen = new Set<string>();
  let lastError: unknown = null;
  for (const r of settled) {
    if (r.status === "rejected") { lastError = r.reason; continue; }
    for (const item of r.value) {
      if (!seen.has(item.url)) { seen.add(item.url); merged.push(item); }
    }
  }
  if (!merged.length && lastError) {
    throw lastError instanceof Error ? lastError : new Error("Busca indisponível");
  }
  return merged;
}

// ---------- conferência contra a fonte ----------

const PHONE_RE = /(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?9?\d{4}[-.\s]?\d{4}/g;

export function extractPhone(text: string): string | null {
  const matches = text.match(PHONE_RE) ?? [];
  for (const m of matches) {
    const digits = m.replace(/\D/g, "");
    // Telefone brasileiro plausível: 10–13 dígitos com DDD.
    if (digits.length >= 10 && digits.length <= 13) return m.trim();
  }
  return null;
}

export function extractRating(text: string): string | null {
  const m = text.match(/(\d[.,]\d)\s*(?:\/\s*5|estrelas?|de avaliação)/i);
  return m ? m[1].replace(".", ",") : null;
}

export function normalizeName(name: string): string {
  return name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}

function domainOf(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
}

const AGGREGATORS = [
  "tripadvisor", "restaurantguru", "solutudo", "multilocal", "guia",
  "telelistas", "apontador", "yelp", "foursquare", "kekanto", "lista",
  "paginasamarelas", "encontra", "achei", "busca", "wikipedia", "youtube",
];

function channelOf(url: string, phone: string | null): string {
  const d = domainOf(url);
  if (d.includes("instagram.com")) return "instagram";
  if (d.includes("wa.me") || d.includes("whatsapp")) return "whatsapp";
  if (AGGREGATORS.some((a) => d.includes(a))) return "plataforma";
  if (phone) return "whatsapp";
  return "outro";
}

function cleanName(title: string): string {
  // Tira sufixos comuns de título de página ("| Instagram", "- Facebook"...).
  return title
    .split(/\s[|•–—-]\s/)[0]
    .replace(/\s*\(@[^)]+\)\s*$/, "")
    .replace(/\s+no Instagram$/i, "")
    .trim()
    .slice(0, 120);
}

// Qualificação estruturada 0–100 com motivo, só com sinais da fonte.
export function qualify(r: RawResult, query: string): FoundProspect | null {
  const name = cleanName(r.title);
  if (name.length < 3) return null;
  const text = `${r.title} ${r.snippet}`;
  const phone = extractPhone(text);
  const rating = extractRating(text);
  const channel = channelOf(r.url, phone);
  const domain = domainOf(r.url);
  const isAggregator = AGGREGATORS.some((a) => domain.includes(a));
  const lower = text.toLowerCase();

  let score = 32;
  const reasons: string[] = [];
  if (channel === "instagram") { score += 16; reasons.push("perfil comercial público no Instagram"); }
  if (phone) {
    score += 18; reasons.push("telefone comercial divulgado na fonte");
    if (/(?:^|\D)9\d{4}/.test(phone.replace(/\D/g, "").slice(-9))) {
      score += 4; reasons.push("número de celular (provável WhatsApp)");
    }
  }
  if (rating) {
    const value = Number(rating.replace(",", "."));
    score += Math.max(2, Math.round((value - 3) * 6));
    reasons.push(`avaliação ${rating}/5 na fonte`);
  }
  if (/sem site|não tem site|apenas (no )?instagram|só (no )?instagram/.test(lower)) {
    score += 12; reasons.push("sinal de ausência de site próprio");
  }
  if (/whatsapp|pedidos|encomendas|delivery|entrega/.test(lower)) {
    score += 7; reasons.push("vende/atende online");
  }
  if (isAggregator) { score -= 16; reasons.push("aparece em diretório/lista, conferir o negócio direto"); }
  else if (channel === "outro") { score += 5; reasons.push("página própria pública"); }
  // Relevância graduada com a busca + categoria pedida no título.
  const words = normalizeName(query).split(" ").filter((w) => w.length > 3);
  const textNorm = normalizeName(text);
  const hits = words.filter((w) => textNorm.includes(w.replace(/s$/, ""))).length;
  if (words.length) score += Math.round((hits / words.length) * 12);
  const categoryWord = words[0]?.replace(/s$/, "");
  if (categoryWord && normalizeName(name).includes(categoryWord.slice(0, 5))) {
    score += 8; reasons.push("categoria pedida no nome do negócio");
  }
  score = Math.max(5, Math.min(97, score));

  const contact =
    phone ??
    (channel === "instagram" || channel === "whatsapp" ? r.url : null);
  if (!contact) {
    reasons.push("sem telefone/canal público na fonte — contato não divulgado, confira a fonte antes de abordar");
  }

  return {
    name,
    segment: null,
    city: null,
    channel,
    contact,
    source_label: `Fonte pública: ${domain}`,
    source_url: r.url,
    score,
    signals: reasons.length ? reasons.join("; ") : "resultado público relacionado à busca",
  };
}

// ---------- IA opcional (chave só no servidor) ----------

async function aiExtract(
  results: RawResult[], query: string, businessContext: string
): Promise<FoundProspect[] | null> {
  const gemini = process.env.GEMINI_API_KEY;
  const groq = process.env.GROQ_API_KEY;
  if (!gemini && !groq) return null;

  const prompt = `Você extrai compradores potenciais de resultados de busca pública.
Contexto de quem vende: ${businessContext}
Busca: "${query}"
Resultados (JSON): ${JSON.stringify(results.slice(0, 18))}
Responda SOMENTE um array JSON de objetos {name, segment, city, channel (whatsapp|instagram|email|plataforma|presencial|outro), contact, source_url, score (0-100), signals}.
Regras: use apenas empresas presentes nos resultados; source_url deve ser exatamente uma das URLs dadas; contact só se constar no título/snippet; não invente telefone, avaliação nem empresa.`;

  try {
    let text = "";
    if (gemini) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${gemini}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
          signal: AbortSignal.timeout(45000),
        }
      );
      if (!res.ok) return null;
      const json = await res.json();
      text = json?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    } else if (groq) {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${groq}` },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.2,
        }),
        signal: AbortSignal.timeout(45000),
      });
      if (!res.ok) return null;
      const json = await res.json();
      text = json?.choices?.[0]?.message?.content ?? "";
    }
    const match = text.match(/\[[\s\S]*\]/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]) as Record<string, unknown>[];
    const byUrl = new Map(results.map((r) => [r.url, r]));
    const out: FoundProspect[] = [];
    for (const p of parsed) {
      const url = String(p.source_url ?? "");
      const source = byUrl.get(url);
      if (!source) continue; // fonte precisa ser um resultado real
      const sourceText = `${source.title} ${source.snippet}`;
      let contact = typeof p.contact === "string" ? p.contact : null;
      // Telefone só vale se constar no texto da fonte.
      if (contact && /\d{4}/.test(contact)) {
        const digits = contact.replace(/\D/g, "");
        if (!sourceText.replace(/\D/g, "").includes(digits.slice(-8))) contact = null;
      }
      const name = String(p.name ?? "").trim().slice(0, 120);
      if (name.length < 3) continue;
      out.push({
        name,
        segment: typeof p.segment === "string" ? p.segment : null,
        city: typeof p.city === "string" ? p.city : null,
        channel: ["whatsapp", "instagram", "email", "plataforma", "presencial", "outro"]
          .includes(String(p.channel)) ? String(p.channel) : channelOf(url, contact),
        contact,
        source_label: `Fonte pública: ${domainOf(url)}`,
        source_url: url,
        score: Math.max(5, Math.min(97, Number(p.score) || 50)),
        signals: String(p.signals ?? "extraído da fonte pública").slice(0, 300),
      });
    }
    return out.length ? out : null;
  } catch {
    return null;
  }
}

import { osmSearch } from "@/lib/osm";

export async function runResearch(
  query: string, businessContext: string
): Promise<{ prospects: FoundProspect[]; usedAi: boolean; rawCount: number; relatedCount: number; noContactCount: number }> {
  const queries = [query, `${query} contato whatsapp`, `${query} instagram`];
  // OSM em paralelo com a busca web (não soma o tempo das duas).
  const osmPromise = osmSearch(query).catch(() => [] as FoundProspect[]);
  const all: RawResult[] = [];
  const seenUrl = new Set<string>();
  for (const [i, q] of queries.entries()) {
    if (i > 0) await new Promise((r) => setTimeout(r, 900));
    try {
      for (const r of await webSearch(q)) {
        if (!seenUrl.has(r.url)) { seenUrl.add(r.url); all.push(r); }
      }
    } catch {
      // Uma consulta falhar não derruba a varredura inteira.
    }
  }
  const osm = await osmPromise;

  if (!all.length && !osm.length) throw new Error("A busca pública não retornou resultados agora. Tente de novo em alguns minutos.");

  // Relevância mínima: o resultado precisa citar algum termo da busca
  // (sem acento, singular/plural) no título ou no trecho — corta lixo
  // de motor que devolve página fora do tema.
  const terms = normalizeName(query).split(" ")
    .filter((w) => w.length > 3)
    .map((w) => w.replace(/s$/, ""));
  const relevant = all.filter((r) => {
    if (!terms.length) return true;
    const text = normalizeName(`${r.title} ${r.snippet}`);
    return terms.some((t) => text.includes(t));
  });

  const ai = relevant.length ? await aiExtract(relevant, query, businessContext) : null;
  const webFound = ai ?? relevant
    .map((r) => qualify(r, query))
    .filter((p): p is FoundProspect => p !== null);
  const found = [...osm, ...webFound].map((p) =>
    p.contact || p.signals.includes("sem telefone/canal")
      ? p
      : {
          ...p,
          signals: `${p.signals}; sem telefone/canal público na fonte — contato não divulgado, confira a fonte antes de abordar`,
        }
  );

  // Prioridade: contato público conferido primeiro, categoria exata
  // antes da próxima, depois score. Ordenar antes do dedupe faz a
  // versão com contato vencer a duplicata sem contato.
  const priority = (a: FoundProspect, b: FoundProspect) =>
    Number(Boolean(b.contact)) - Number(Boolean(a.contact)) ||
    Number(!(b.segment ?? "").includes("próxima")) - Number(!(a.segment ?? "").includes("próxima")) ||
    b.score - a.score;
  found.sort(priority);

  // Dedupe dentro da varredura: nome normalizado e telefone.
  const seenName = new Set<string>();
  const seenPhone = new Set<string>();
  const deduped = found.filter((p) => {
    const n = normalizeName(p.name);
    const phone = (p.contact ?? "").replace(/\D/g, "");
    if (seenName.has(n)) return false;
    if (phone.length >= 10 && seenPhone.has(phone)) return false;
    seenName.add(n);
    if (phone.length >= 10) seenPhone.add(phone);
    return true;
  }).sort(priority);

  return {
    prospects: deduped,
    usedAi: Boolean(ai),
    rawCount: all.length + osm.length,
    relatedCount: deduped.filter((p) => (p.segment ?? "").includes("próxima")).length,
    noContactCount: deduped.filter((p) => !p.contact).length,
  };
}

export function aiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY);
}
