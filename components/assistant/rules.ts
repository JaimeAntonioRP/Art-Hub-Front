import type { CatalogFilters, CatalogResponse } from "@/lib/api";

/**
 * Motor de reglas del asistente. Funciones puras: corre entero en el navegador del
 * visitante y no llama al servidor. Solo la búsqueda de obras consulta GET /api/artworks.
 */

export type Facets = CatalogResponse["facets"];

/** Enlace dentro de una respuesta. */
export type ReplyLink = { label: string; href: string };

export type FaqId =
  | "comprar" | "certificado" | "verificar" | "pared" | "envio"
  | "marcos" | "cuenta" | "artista" | "contacto" | "muestra" | "saludo" | "gracias";

export type Intent =
  | { kind: "search"; filters: CatalogFilters; summary: string[]; alternatives: string[] }
  | { kind: "ask-search" }
  | { kind: "faq"; id: FaqId }
  | { kind: "text-search"; q: string }
  | { kind: "fallback" };

/** Minúsculas, sin tildes ni signos, espacios simples. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9ñ\s.,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** «2000», «2,000», «2.500», «2 mil», «2k», «1.5 mil» → número. */
function readAmount(raw: string, suffix?: string): number | null {
  let s = raw.replace(/\s/g, "");
  // «2.500» o «2,500» con tres cifras después del separador es separador de miles.
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, "");
  else s = s.replace(",", ".");
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) return null;
  return suffix === "mil" || suffix === "k" ? Math.round(n * 1000) : Math.round(n);
}

const AMOUNT = String.raw`(\d[\d.,]*)\s*(mil|k)?`;
const CURRENCY = String.raw`(?:s\/?\.?\s*|soles\s*|usd\s*|us\s*|dolares\s*|\$\s*)?`;

export function parseBudget(t: string): { min?: number; max?: number } {
  const between = t.match(new RegExp(String.raw`entre\s+${CURRENCY}${AMOUNT}\s+(?:y|a)\s+${CURRENCY}${AMOUNT}`));
  if (between) {
    const a = readAmount(between[1], between[2]);
    const b = readAmount(between[3], between[4]);
    if (a !== null && b !== null) return { min: Math.min(a, b), max: Math.max(a, b) };
  }
  const max = t.match(new RegExp(String.raw`(?:menos de|hasta|maximo|max|no mas de|por debajo de|tope de|presupuesto de|tengo)\s+${CURRENCY}${AMOUNT}`));
  const min = t.match(new RegExp(String.raw`(?:mas de|desde|minimo|a partir de|por encima de|sobre)\s+${CURRENCY}${AMOUNT}`));
  const out: { min?: number; max?: number } = {};
  if (max) { const n = readAmount(max[1], max[2]); if (n) out.max = n; }
  if (min) { const n = readAmount(min[1], min[2]); if (n !== null) out.min = n; }
  return out;
}

/** Palabras que no identifican a un artista ni a una técnica. */
const STOP = new Set(["sobre", "para", "con", "del", "los", "las", "una", "uno", "obra", "obras", "papel", "tela", "lienzo", "tecnica", "textura", "relieve", "artista", "artistas", "anonimo"]);

function words(s: string): string[] {
  return normalize(s).split(" ").filter((w) => w.length >= 4 && !STOP.has(w));
}

function hasWord(t: string, w: string): boolean {
  return new RegExp(`(^|\\s)${w}`).test(t);
}

/** Técnicas que coinciden: primero la nombrada entera, luego por su palabra principal. */
export function matchTechniques(t: string, techniques: string[]): string[] {
  const full = techniques.filter((tech) => t.includes(normalize(tech))).sort((a, b) => b.length - a.length);
  // Las variantes con la misma palabra principal («Óleo sobre lienzo» para «óleo») quedan como alternativas.
  const partial = techniques.filter((tech) => {
    const main = words(tech)[0];
    return !full.includes(tech) && (main ? hasWord(t, main) : false);
  });
  return [...full, ...partial];
}

export function matchArtist(t: string, artists: Facets["artists"]): Facets["artists"][number] | null {
  const full = artists.find((a) => t.includes(normalize(a.name)));
  if (full) return full;
  // Por apellido o nombre suelto (al menos 4 letras), si solo coincide un artista.
  const partial = artists.filter((a) => words(a.name).some((w) => hasWord(t, w)));
  return partial.length === 1 ? partial[0] : null;
}

const FAQ_RULES: { id: FaqId; keys: string[] }[] = [
  { id: "verificar", keys: ["verific", "qr", "falsific", "autentic", "es original", "es real", "valido"] },
  { id: "certificado", keys: ["certific", "expediente", "garantia", "peritaje"] },
  { id: "pared", keys: ["pared", "realidad aumentada", " ar ", "como se ve", "como quedaria", "mi casa", "mi sala", "escala", "3d"] },
  { id: "envio", keys: ["envio", "enviar", "envian", "delivery", "entrega", "despacho", "extranjero", "internacional", "provincia"] },
  { id: "marcos", keys: ["marco", "enmarc", "moldura"] },
  { id: "artista", keys: ["soy artista", "vender mi", "vender mis", "publicar mi", "publicar mis", "subir mis", "registrar mis obras", "como artista"] },
  { id: "cuenta", keys: ["cuenta", "registr", "contrasena", "ingresar", "login", "mis solicitudes", "iniciar sesion"] },
  { id: "comprar", keys: ["compr", "pagar", "pago", "reserv", "adquirir", "tarjeta", "yape", "transferencia", "cuotas"] },
  { id: "muestra", keys: ["gioconda", "mona lisa", "dominio publico", "muestra", "van gogh", "no a la venta"] },
  { id: "contacto", keys: ["contacto", "contactar", "asesor", "humano", "persona", "hablar con", "telefono", "correo", "email", "whatsapp", "llamar"] },
  { id: "gracias", keys: ["gracias", "genial", "perfecto", "excelente"] },
  { id: "saludo", keys: ["hola", "buenas", "buenos dias", "buenas tardes", "buenas noches", "hey"] },
];

const SEARCH_WORDS = ["obra", "cuadro", "pintura", "busco", "buscar", "quiero", "recomienda", "regalo", "mostrar", "muestrame", "ver obras", "catalogo", "escultura", "grabado", "fotografia", "disponible", "barato", "economic", "caro"];

export function parseQuery(input: string, facets: Facets | null): Intent {
  const t = ` ${normalize(input)} `;
  if (!t.trim()) return { kind: "fallback" };

  const filters: CatalogFilters = { availability: "disponible" };
  const summary: string[] = [];
  let alternatives: string[] = [];

  const budget = parseBudget(t);
  if (budget.min !== undefined) { filters.price_min = String(budget.min); summary.push(`desde ${budget.min}`); }
  if (budget.max !== undefined) { filters.price_max = String(budget.max); summary.push(`hasta ${budget.max}`); }

  if (facets) {
    const techs = matchTechniques(t, facets.techniques);
    if (techs.length) {
      filters.technique = techs[0];
      summary.push(techs[0].toLowerCase());
      alternatives = techs.slice(1, 4);
    }
    const artist = matchArtist(t, facets.artists);
    if (artist) { filters.artist = artist.slug; summary.push(`de ${artist.name}`); }
    const category = facets.categories?.find((c) => hasWord(t, normalize(c.name).replace(/(es|s)$/, "")) || hasWord(t, c.slug));
    if (category) { filters.category = category.slug; summary.push(`categoría ${category.name.toLowerCase()}`); }
  }

  if (/(barat|economic|accesible|menor precio)/.test(t)) { filters.sort = "price_asc"; summary.push("de menor a mayor precio"); }
  else if (/(cara|caro|exclusiv|mayor precio)/.test(t)) { filters.sort = "price_desc"; summary.push("de mayor a menor precio"); }

  const hasFilters = Boolean(filters.technique || filters.artist || filters.category || filters.price_min || filters.price_max);
  const faq = FAQ_RULES.find((r) => r.keys.some((k) => t.includes(k)));

  // Un pedido con filtros es una búsqueda, aunque mencione «comprar» («quiero comprar un óleo»).
  if (hasFilters && (!faq || faq.id === "comprar" || faq.id === "saludo")) {
    return { kind: "search", filters, summary, alternatives };
  }
  if (faq) return { kind: "faq", id: faq.id };
  if (filters.sort) return { kind: "search", filters, summary, alternatives };
  if (SEARCH_WORDS.some((w) => t.includes(w))) return { kind: "ask-search" };

  // Último intento: título, código o nombre de artista (lo que busca el campo q del catálogo).
  const q = input.trim();
  if (q.length >= 3 && q.length <= 60 && /[a-z0-9]/i.test(q)) return { kind: "text-search", q };
  return { kind: "fallback" };
}

/** Respuestas fijas. Los textos siguen lo que ya promete el sitio. */
export const FAQ: Record<FaqId, { text: string; links?: ReplyLink[] }> = {
  saludo: {
    text: "¡Hola! Puedo buscarte obras por técnica, artista o presupuesto, y resolver dudas sobre la compra o los certificados. Prueba con «óleo hasta 2000».",
  },
  gracias: { text: "¡Con gusto! Si necesitas algo más, aquí estoy." },
  comprar: {
    text:
      "En la ficha de cada obra pulsa «Me interesa esta obra» y deja tus datos. Un asesor de ArtHub te escribe para resolver dudas, reservarla y coordinar el pago y la entrega. No hay pagos en línea y consultar no cuesta nada.",
    links: [{ label: "Ver obras disponibles", href: "/obras?availability=disponible" }, { label: "Cómo funciona", href: "/como-funciona" }],
  },
  certificado: {
    text:
      "Cada obra vendida puede llevar un certificado de ArtHub con código QR. Acredita que la obra está registrada y que su expediente fue revisado por ArtHub. No es un peritaje de autenticidad.",
    links: [{ label: "Verificar un certificado", href: "/verificar" }, { label: "Cómo funciona", href: "/como-funciona" }],
  },
  verificar: {
    text:
      "Escanea el QR del certificado con la cámara del teléfono, o escribe su número en la página de verificación. Si tienes el PDF, también puedes comprobar ahí que nadie lo modificó.",
    links: [{ label: "Ir a Verificar", href: "/verificar" }],
  },
  pared: {
    text:
      "En la ficha de una obra, «Ver en mi pared» la muestra a escala aproximada con la cámara del celular (Android con Chrome o iPhone con Safari). En la computadora aparece un QR para abrirla en el teléfono.",
    links: [{ label: "Elegir una obra", href: "/obras" }],
  },
  envio: {
    text:
      "La entrega se coordina con el asesor después de tu solicitud. En la ficha de las obras con compra directa verás las condiciones para Perú y para el extranjero. El total que se muestra no incluye el envío.",
  },
  marcos: {
    text:
      "Cuando la obra lo ofrece, en su ficha puedes elegir el marco y verlo dibujado sobre la foto antes de pedirla.",
    links: [{ label: "Ver obras", href: "/obras" }],
  },
  cuenta: {
    text:
      "Con una cuenta ves el estado de tus solicitudes en «Mis solicitudes». Crearla es gratis y te llega un correo para confirmarla.",
    links: [{ label: "Crear cuenta", href: "/registro?tipo=cliente" }, { label: "Ingresar", href: "/login" }],
  },
  artista: {
    text:
      "Si eres artista, crea tu cuenta de artista: cargas tus obras con su expediente, ArtHub las revisa y, una vez aprobadas, se publican en el catálogo.",
    links: [{ label: "Registrarme como artista", href: "/registro" }],
  },
  muestra: {
    text:
      "Las obras marcadas «Obra de muestra» son de dominio público (sus imágenes vienen de Wikimedia Commons). Se exhiben como referencia: no se venden ni se certifican.",
    links: [{ label: "Ver obras a la venta", href: "/obras?availability=disponible" }],
  },
  contacto: { text: "Puedes escribirnos o llamarnos directamente:" },
};
