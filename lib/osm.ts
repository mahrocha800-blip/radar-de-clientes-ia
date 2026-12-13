// Fonte estruturada gratuita: OpenStreetMap (Nominatim + Overpass).
// Empresas reais cadastradas no mapa, por categoria e cidade, com
// telefone/site quando constam no cadastro. Não bloqueia servidor como
// os motores de busca, então complementa a pesquisa web.

import type { FoundProspect } from "@/lib/search";

const UA = "RadarDeClientesIA/1.0 (prospeccao com fontes publicas)";

// Palavra da busca -> filtro OSM (chave=valor ou chave~regex).
const CATEGORIES: { words: string[]; filter: string; label: string }[] = [
  { words: ["pizzaria", "pizza"], filter: '"amenity"~"restaurant|fast_food"', label: "Pizzaria" },
  { words: ["restaurante", "lanchonete", "hamburgueria", "comida", "almoco", "jantar"], filter: '"amenity"~"restaurant|fast_food|cafe"', label: "Alimentação" },
  { words: ["bar", "boteco", "cervejaria"], filter: '"amenity"~"bar|pub|biergarten"', label: "Bar" },
  { words: ["barbearia", "cabeleireiro", "salao", "beleza", "estetica", "manicure"], filter: '"shop"~"hairdresser|beauty"', label: "Beleza" },
  { words: ["confeitaria", "padaria", "bolo", "doceria"], filter: '"shop"~"bakery|confectionery|pastry"', label: "Confeitaria/Padaria" },
  { words: ["academia", "fitness", "musculacao"], filter: '"leisure"~"fitness_centre|sports_centre"', label: "Academia" },
  { words: ["farmacia", "drogaria"], filter: '"amenity"="pharmacy"', label: "Farmácia" },
  { words: ["mercado", "supermercado", "mercearia", "quitanda"], filter: '"shop"~"supermarket|convenience|grocery"', label: "Mercado" },
  { words: ["oficina", "mecanica", "autopecas", "borracharia"], filter: '"shop"~"car_repair|car_parts|tyres"', label: "Oficina/Auto" },
  { words: ["hotel", "pousada", "hospedagem"], filter: '"tourism"~"hotel|guest_house|hostel"', label: "Hospedagem" },
  { words: ["clinica", "dentista", "odontologia", "medico"], filter: '"amenity"~"clinic|dentist|doctors"', label: "Saúde" },
  { words: ["petshop", "pet", "veterinaria"], filter: '"shop"~"pet|pet_grooming"', label: "Pet" },
  { words: ["roupa", "moda", "boutique", "calcado", "loja"], filter: '"shop"~"clothes|shoes|fashion|department_store|variety_store"', label: "Varejo/Moda" },
  { words: ["material de construcao", "construcao", "ferragens"], filter: '"shop"~"hardware|doityourself|building_materials"', label: "Construção" },
  { words: ["escola", "curso", "educacao"], filter: '"amenity"~"school|college|language_school"', label: "Educação" },
  { words: ["imobiliaria", "imovel"], filter: '"office"="estate_agent"', label: "Imobiliária" },
  { words: ["advocacia", "advogado", "escritorio"], filter: '"office"~"lawyer|company"', label: "Escritório" },
];

function normalize(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function parseCity(query: string): string | null {
  const m = query.match(/\bem\s+([^,;]+?)(?:\s+sem\s|\s+com\s|\s+que\s|$)/i);
  if (!m) return null;
  const city = m[1].replace(/\s*[-/]\s*[A-Z]{2}\s*$/, "").trim();
  return city.length >= 3 ? city : null;
}

function categoryFor(query: string) {
  const q = normalize(query);
  for (const c of CATEGORIES) {
    const word = c.words.find((w) => q.includes(normalize(w)));
    if (word) return { category: c, word: normalize(word) };
  }
  return null;
}

type OsmElement = {
  type: string;
  id: number;
  tags?: Record<string, string>;
};

export async function osmSearch(query: string): Promise<FoundProspect[]> {
  const city = parseCity(query);
  const found = categoryFor(query);
  if (!city || !found) return [];
  const { category, word } = found;

  // 1) Caixa da cidade no Nominatim.
  const nomRes = await fetch(
    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(`${city}, Brasil`)}&format=json&limit=1`,
    { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10000), cache: "no-store" }
  );
  if (!nomRes.ok) return [];
  const places = (await nomRes.json()) as { boundingbox?: string[]; display_name?: string }[];
  const bbox = places[0]?.boundingbox;
  if (!bbox || bbox.length !== 4) return [];
  const [south, north, west, east] = bbox;

  // 2) Empresas da categoria dentro da caixa (Overpass).
  const ql = `[out:json][timeout:15];(node[${category.filter}](${south},${west},${north},${east});way[${category.filter}](${south},${west},${north},${east}););out center tags 40;`;
  // Espelhos públicos do Overpass: o principal vive lotado (502), então
  // tentamos em cadeia até um responder com JSON válido.
  const mirrors = [
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
  ];
  let data: { elements?: OsmElement[] } | null = null;
  for (const mirror of mirrors) {
    try {
      const res = await fetch(mirror, {
        method: "POST",
        headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded" },
        body: `data=${encodeURIComponent(ql)}`,
        signal: AbortSignal.timeout(25000),
        cache: "no-store",
      });
      if (!res.ok) continue;
      const json = (await res.json()) as { elements?: OsmElement[] };
      if (Array.isArray(json.elements)) { data = json; break; }
    } catch {
      // próximo espelho
    }
  }
  if (!data) return [];

  const prospects: FoundProspect[] = [];
  for (const el of data.elements ?? []) {
    const t = el.tags ?? {};
    const name = (t.name ?? "").trim();
    if (name.length < 3) continue;
    const phone = t.phone || t["contact:phone"] || t["contact:mobile"] || null;
    const whatsapp = t["contact:whatsapp"] || null;
    const website = t.website || t["contact:website"] || null;
    const instagram = t["contact:instagram"] || null;
    const street = [t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(", ");
    const contact = whatsapp || phone || instagram || website || null;

    // Categoria pedida primeiro: exata quando nome/cozinha/tipo do
    // cadastro confirma o segmento; senão é categoria próxima, rotulada
    // como tal e pontuada abaixo — sem misturar segmentos em silêncio.
    const stem = word.replace(/s$/, "").slice(0, 5);
    const tagText = normalize(
      [name, t.cuisine ?? "", t.amenity ?? "", t.shop ?? "", t.leisure ?? "", t.tourism ?? "", t.office ?? ""].join(" ")
    );
    const exact = tagText.includes(stem) ||
      (category.label === "Pizzaria" && /pizza/.test(tagText));

    let score = exact ? 58 : 44;
    const reasons: string[] = [
      exact
        ? `categoria pedida (${category.label}) confirmada no cadastro público em ${city}`
        : `categoria próxima (${category.label}) em ${city} — não é exatamente o segmento pedido, confira antes de abordar`,
    ];
    if (phone || whatsapp) { score += 18; reasons.push("telefone comercial no cadastro público"); }
    if (whatsapp) { score += 6; reasons.push("WhatsApp divulgado no cadastro"); }
    if (instagram) { score += 10; reasons.push("Instagram comercial divulgado"); }
    if (!website) { score += 10; reasons.push("sem site cadastrado no mapa"); }
    else { score -= 4; reasons.push("já tem site cadastrado"); }
    if (street) { score += 4; reasons.push(`endereço público: ${street}`); }
    if (t.opening_hours) { score += 3; reasons.push("horário de funcionamento divulgado"); }
    if (t["addr:city"] && normalize(t["addr:city"]).includes(normalize(city))) score += 3;
    if (!contact) {
      reasons.push("sem telefone/canal público na fonte — contato não divulgado, confira a fonte antes de abordar");
    }

    prospects.push({
      name,
      segment: exact ? category.label : `${category.label} (categoria próxima)`,
      city,
      channel: whatsapp || phone ? "whatsapp" : instagram ? "instagram" : "presencial",
      contact,
      source_label: "Fonte pública: OpenStreetMap",
      source_url: `https://www.openstreetmap.org/${el.type}/${el.id}`,
      score: Math.max(25, Math.min(96, score)),
      signals: reasons.join("; "),
    });
  }
  // Com contato conferido primeiro, categoria exata antes da próxima.
  return prospects.sort((a, b) =>
    Number(Boolean(b.contact)) - Number(Boolean(a.contact)) ||
    Number(!(b.segment ?? "").includes("próxima")) - Number(!(a.segment ?? "").includes("próxima")) ||
    b.score - a.score
  );
}
