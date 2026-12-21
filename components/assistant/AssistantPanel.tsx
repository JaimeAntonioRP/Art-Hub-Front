"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { API_BASE, type CatalogFilters, type CatalogResponse } from "@/lib/api";
import { catalogHref } from "@/lib/catalog";
import type { SiteData } from "@/lib/content";
import { formatArtworkPrice } from "@/lib/format";
import { FAQ, parseQuery, type Facets, type ReplyLink } from "./rules";

type Chip = { label: string; send?: string; href?: string };
type Card = { id: number; title: string; artist: string; image: string | null; price: string };
type Msg = {
  from: "bot" | "user";
  text: string;
  links?: ReplyLink[];
  cards?: Card[];
  chips?: Chip[];
  contact?: boolean;
};

const CHAT_KEY = "arthub-asistente-chat";
const FACETS_KEY = "arthub-asistente-facets";
const MIN_GAP_MS = 2000; // una búsqueda cada 2 s, como máximo
const MAX_MSGS = 40;

const GREETING: Msg = {
  from: "bot",
  text: "Hola, soy el asistente de ArtHub. Te ayudo a encontrar una obra o a resolver dudas. ¿Qué buscas?",
};

const BASE_CHIPS: Chip[] = [
  { label: "Buscar una obra", send: "Quiero buscar una obra" },
  { label: "¿Cómo compro?", send: "¿Cómo compro una obra?" },
  { label: "Verificar un certificado", send: "¿Cómo verifico un certificado?" },
  { label: "Ver en mi pared", send: "¿Cómo veo la obra en mi pared?" },
  { label: "Hablar con alguien", send: "Quiero hablar con una persona" },
];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function readSession<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function toCards(res: CatalogResponse): Card[] {
  return res.data.map((a) => ({
    id: a.id,
    title: a.title,
    artist: a.artist_name,
    image: a.image_url,
    price: formatArtworkPrice(a),
  }));
}

export default function AssistantPanel({
  open, onClose, contact,
}: { open: boolean; onClose: () => void; contact: SiteData["contact"] }) {
  const pathname = usePathname();
  const [messages, setMessages] = useState<Msg[]>(() => readSession<Msg[]>(CHAT_KEY) ?? [GREETING]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const facets = useRef<Facets | null>(readSession<Facets>(FACETS_KEY));
  const cache = useRef(new Map<string, CatalogResponse>());
  const lastCall = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try { sessionStorage.setItem(CHAT_KEY, JSON.stringify(messages.slice(-MAX_MSGS))); } catch { /* sin almacenamiento */ }
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  /** GET /artworks con caché en memoria y una pausa mínima entre llamadas. */
  const fetchCatalog = useCallback(async (params: Record<string, string>): Promise<CatalogResponse | null> => {
    const qs = new URLSearchParams(params).toString();
    const hit = cache.current.get(qs);
    if (hit) return hit;
    const gap = Date.now() - lastCall.current;
    if (gap < MIN_GAP_MS) await wait(MIN_GAP_MS - gap);
    lastCall.current = Date.now();
    try {
      const res = await fetch(`${API_BASE}/artworks?${qs}`, { headers: { Accept: "application/json" } });
      if (!res.ok) return null;
      const json = (await res.json()) as CatalogResponse;
      cache.current.set(qs, json);
      return json;
    } catch {
      return null;
    }
  }, []);

  /** Las opciones de filtros (técnicas, artistas, categorías) se piden una vez por sesión. */
  const getFacets = useCallback(async (): Promise<Facets | null> => {
    if (facets.current) return facets.current;
    const res = await fetchCatalog({ per_page: "1" });
    if (res?.facets) {
      facets.current = res.facets;
      try { sessionStorage.setItem(FACETS_KEY, JSON.stringify(res.facets)); } catch { /* sin almacenamiento */ }
    }
    return facets.current;
  }, [fetchCatalog]);

  const reply = useCallback(async (text: string): Promise<Msg> => {
    const f = await getFacets();
    const intent = parseQuery(text, f);

    switch (intent.kind) {
      case "faq": {
        const faq = FAQ[intent.id];
        return { from: "bot", text: faq.text, links: faq.links, contact: intent.id === "contacto" };
      }
      case "ask-search": {
        const chips: Chip[] = [
          ...(f?.techniques.slice(0, 4).map((t) => ({ label: t, send: t })) ?? []),
          { label: "Hasta 1,000", send: "obras hasta 1000" },
          { label: "Hasta 3,000", send: "obras hasta 3000" },
          ...(f?.categories?.slice(0, 3).map((c) => ({ label: `Artistas: ${c.name}`, send: c.name })) ?? []),
        ];
        return {
          from: "bot",
          text: "Cuéntame qué te gustaría: una técnica, un artista o un presupuesto. Por ejemplo, «acuarela hasta 1500» o el nombre de un artista.",
          chips,
          links: [{ label: "Ver todo el catálogo", href: "/obras" }],
        };
      }
      case "search": {
        const filters: CatalogFilters = intent.filters;
        const res = await fetchCatalog({ ...(filters as Record<string, string>), per_page: "3" });
        if (!res) return errorMsg();
        const what = intent.summary.length ? ` (${intent.summary.join(", ")})` : "";
        const alt: Chip[] = intent.alternatives.map((t) => ({ label: `Probar: ${t}`, send: t }));
        if (!res.data.length) {
          return {
            from: "bot",
            text: `No encontré obras disponibles${what}. Prueba con otro presupuesto o técnica.`,
            chips: [...alt, { label: "Buscar otra cosa", send: "Quiero buscar una obra" }],
            links: [
              ...(filters.price_min || filters.price_max
                ? [{ label: "Ver sin límite de precio", href: catalogHref({ ...filters, price_min: undefined, price_max: undefined }) }]
                : []),
              { label: "Ver todas las disponibles", href: "/obras?availability=disponible" },
            ],
          };
        }
        const total = res.meta.total;
        return {
          from: "bot",
          text: total > res.data.length
            ? `Encontré ${total} obras disponibles${what}. Estas son algunas:`
            : `Encontré ${total === 1 ? "esta obra disponible" : `${total} obras disponibles`}${what}:`,
          cards: toCards(res),
          chips: alt,
          links: total > res.data.length ? [{ label: `Ver las ${total}`, href: catalogHref(filters) }] : undefined,
        };
      }
      case "text-search": {
        const res = await fetchCatalog({ q: intent.q, per_page: "3" });
        if (res?.data.length) {
          return {
            from: "bot",
            text: "Esto es lo que encontré en el catálogo:",
            cards: toCards(res),
            links: res.meta.total > res.data.length ? [{ label: "Ver todos los resultados", href: catalogHref({ q: intent.q }) }] : undefined,
          };
        }
        return fallback();
      }
      default:
        return fallback();
    }
  }, [fetchCatalog, getFacets]);

  const send = async (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;
    setInput("");
    setMessages((m) => [...m, { from: "user", text }]);
    setBusy(true);
    const msg = await reply(text);
    setMessages((m) => [...m, msg].slice(-MAX_MSGS));
    setBusy(false);
  };

  // En el celular el panel tapa la página: se cierra al seguir un enlace.
  const onLink = () => {
    if (window.matchMedia("(max-width: 640px)").matches) onClose();
  };

  const artworkPage = /^\/obras\/\d+$/.test(pathname);
  const chips: Chip[] = artworkPage
    ? [
        { label: "Preguntar por esta obra", href: "#solicitud" },
        { label: "Verla en mi pared", href: `${pathname}?ar=1` },
        ...BASE_CHIPS.filter((c) => c.label !== "Ver en mi pared"),
      ]
    : BASE_CHIPS;

  const phoneHref = contact.phone ? `tel:${contact.phone.replace(/[^\d+]/g, "")}` : null;

  return (
    <section id="asst-panel" className={`asst-panel${open ? " open" : ""}`} aria-label="Asistente de ArtHub" hidden={!open}>
      <header className="asst-head">
        <div>
          <strong>Asistente ArtHub</strong>
          <span>Respuestas automáticas</span>
        </div>
        <button type="button" className="asst-close" onClick={onClose} aria-label="Cerrar el asistente">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </header>

      <div className="asst-msgs" ref={listRef} aria-live="polite">
        {messages.map((m, i) => (
          <div key={i} className={`asst-msg is-${m.from}`}>
            <p>{m.text}</p>
            {m.cards?.length ? (
              <ul className="asst-cards">
                {m.cards.map((c) => (
                  <li key={c.id}>
                    <Link href={`/obras/${c.id}`} onClick={onLink}>
                      {c.image ? <img src={c.image} alt="" loading="lazy" /> : <span className="asst-noimg" />}
                      <span className="asst-card-t">
                        <b>{c.title}</b>
                        <span>{c.artist}</span>
                        <em>{c.price}</em>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
            {m.contact ? (
              <ul className="asst-contact">
                {contact.email ? <li><a href={`mailto:${contact.email}`}>{contact.email}</a></li> : null}
                {contact.phone && phoneHref ? <li><a href={phoneHref}>{contact.phone}</a></li> : null}
                {!contact.email && !contact.phone ? <li>Déjanos tus datos en la ficha de una obra y un asesor te escribe.</li> : null}
              </ul>
            ) : null}
            {m.links?.length ? (
              <div className="asst-links">
                {m.links.map((l) => <Link key={l.href + l.label} href={l.href} onClick={onLink}>{l.label} →</Link>)}
              </div>
            ) : null}
            {m.chips?.length && i === messages.length - 1 ? (
              <div className="asst-chips">
                {m.chips.map((c) => <button key={c.label} type="button" onClick={() => send(c.send ?? c.label)}>{c.label}</button>)}
              </div>
            ) : null}
          </div>
        ))}
        {busy ? <div className="asst-msg is-bot asst-typing" aria-label="Buscando"><span /><span /><span /></div> : null}
      </div>

      <div className="asst-quick" aria-label="Accesos rápidos">
        {chips.map((c) =>
          c.href ? (
            <a key={c.label} href={c.href} onClick={onLink}>{c.label}</a>
          ) : (
            <button key={c.label} type="button" onClick={() => send(c.send ?? c.label)} disabled={busy}>{c.label}</button>
          ),
        )}
      </div>

      <form className="asst-form" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ej.: óleo hasta 2000"
          aria-label="Escribe tu pregunta"
          maxLength={120}
          autoComplete="off"
        />
        <button type="submit" className="btn btn-gold" disabled={busy || !input.trim()} aria-label="Enviar">Enviar</button>
      </form>
    </section>
  );
}

function fallback(): Msg {
  return {
    from: "bot",
    text: "No entendí bien. Puedo buscar obras por técnica, artista o presupuesto, o contarte cómo comprar y verificar un certificado. Si prefieres, te pongo en contacto con una persona.",
    chips: [
      { label: "Buscar una obra", send: "Quiero buscar una obra" },
      { label: "Hablar con alguien", send: "Quiero hablar con una persona" },
    ],
  };
}

function errorMsg(): Msg {
  return {
    from: "bot",
    text: "No pude consultar el catálogo en este momento. Puedes verlo directamente:",
    links: [{ label: "Ir al catálogo", href: "/obras" }],
  };
}
