import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArtworkCard } from "@/components/ArtworkCard";
import { CollectionStatus } from "@/components/collections/CollectionGrid";
import { API_BASE, type ArtworkCard as Work } from "@/lib/api";
import { getCatalog } from "@/lib/catalog";
import { getCollections, getSite, type Collection } from "@/lib/content";
import "@/components/catalog/catalog.css";
import "@/components/collections/collections.css";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type Author = { key: string; name: string; total: number; photo_url: string | null };

const ANONYMOUS = "Artista anónimo";
/** Tope de páginas del catálogo que se leen para armar la sala (12 obras por página). */
const MAX_PAGES = 10;

async function findCollection(params: Props["params"]) {
  const { slug } = await params;
  const collections = await getCollections();
  // Si la API no responde es un error temporal, no una página inexistente.
  if (!collections) throw new Error("No se pudieron cargar las colecciones.");
  return collections.find((c) => c.slug === slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const collection = await findCollection(params);
  return collection ? { title: collection.name, description: collection.description ?? undefined } : {};
}

/** Todas las obras publicadas de la colección; null si la API no responde. */
async function getCollectionWorks(slug: string): Promise<Work[] | null> {
  const first = await getCatalog({ category: slug });
  if (!first) return null;
  const works = [...first.data];
  const pages = Math.min(first.meta.last_page, MAX_PAGES);
  for (let page = 2; page <= pages; page++) {
    const next = await getCatalog({ category: slug, page: String(page) });
    if (!next) break;
    works.push(...next.data);
  }
  return works;
}

/** Retratos públicos de los artistas, por slug. Si la API falla, las tarjetas muestran iniciales. */
async function getArtistPhotos(): Promise<Map<string, string>> {
  const photos = new Map<string, string>();
  try {
    const res = await fetch(`${API_BASE}/artists`, { headers: { Accept: "application/json" }, next: { revalidate: 60 } });
    if (!res.ok) return photos;
    const artists = (await res.json()) as { slug: string; photo_url: string | null }[];
    for (const a of artists) if (a.photo_url) photos.set(a.slug, a.photo_url);
  } catch {
    // Sin retratos: se muestran las iniciales.
  }
  return photos;
}

const authorKey = (w: Work) => w.artist_slug ?? "anonimo";
const authorName = (w: Work) => w.artist_name?.trim() || ANONYMOUS;

/** Autores de la colección, armados con sus obras publicadas (sin nombres fijos en el código). */
function listAuthors(works: Work[], photos: Map<string, string>): Author[] {
  const authors = new Map<string, Author>();
  for (const w of works) {
    const key = authorKey(w);
    const author = authors.get(key);
    if (author) author.total += 1;
    else authors.set(key, { key, name: authorName(w), total: 1, photo_url: photos.get(key) ?? null });
  }
  return [...authors.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "es"));
}

function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join("");
}

/** Texto de «Venta»: el del panel si existe; en Autodidactas las obras no son únicas. */
function saleLabel(collection: Collection): string {
  if (collection.sale_label) return collection.sale_label;
  return collection.slug === "autodidactas" ? "Pintura hecha a mano, bajo pedido" : "Obra única, bajo pedido";
}

/** Enlace de WhatsApp para «Avísame cuando abra»; null si el sitio no tiene teléfono. */
function notifyHref(phone: string | null, collectionName: string): string | null {
  const digits = phone?.replace(/\D/g, "");
  if (!digits) return null;
  const text = `Hola, quiero que me avisen cuando abra la colección ${collectionName} de ArtHub.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() || undefined;

/** Sala de una colección: sus autores registrados y sus tipos de obra disponibles. */
export default async function CollectionPage({ params, searchParams }: Props) {
  const collection = await findCollection(params);
  if (!collection) notFound();

  const query = await searchParams;
  const [works, photos, site] = await Promise.all([
    collection.total_obras > 0 ? getCollectionWorks(collection.slug) : Promise.resolve<Work[]>([]),
    getArtistPhotos(),
    getSite(),
  ]);

  const base = `/colecciones/${collection.slug}`;
  const authors = works ? listAuthors(works, photos) : [];
  const types = works ? [...new Set(works.map((w) => w.work_type?.trim()).filter((t): t is string => Boolean(t)))].sort((a, b) => a.localeCompare(b, "es")) : [];

  // Filtros de la URL; se ignoran los que no existen en esta colección.
  const author = authors.find((a) => a.key === one(query.autor));
  const type = types.find((t) => t === one(query.tipo));
  const visible = (works ?? []).filter((w) => (!author || authorKey(w) === author.key) && (!type || w.work_type?.trim() === type));

  const href = (next: { autor?: string; tipo?: string }) => {
    const qs = new URLSearchParams(Object.entries(next).filter((entry): entry is [string, string] => Boolean(entry[1]))).toString();
    return qs ? `${base}?${qs}#obras` : `${base}#obras`;
  };
  const notify = notifyHref(site.contact.phone, collection.name);

  return (
    <div className="col-room" data-surface={collection.theme === "noche" ? "dark" : undefined}>
      <section className="cat-head">
        <div className="wrap">
          <div className="eyebrow"><Link href="/colecciones">Colecciones de autor</Link></div>
          <h1>{collection.name}</h1>
          {collection.description ? <p>{collection.description}</p> : null}
          <dl className="col-facts">
            <div><dt>Estado</dt><dd><CollectionStatus status={collection.status} /></dd></div>
            {collection.price_label ? <div><dt>Precio referencial</dt><dd>{collection.price_label}</dd></div> : null}
            <div><dt>Venta</dt><dd>{saleLabel(collection)}</dd></div>
            <div><dt>Respaldo</dt><dd>Código ArtHub y registro de procedencia</dd></div>
          </dl>
        </div>
      </section>

      <section className="cat-body">
        <div className="wrap">
          {works === null ? (
            <div className="col-empty">
              <h2>No pudimos cargar las obras</h2>
              <p>Vuelve a intentarlo en unos minutos.</p>
            </div>
          ) : authors.length === 0 ? (
            <div className="col-empty">
              <h2>Próximamente</h2>
              <p>Muy pronto conocerás a los autores de esta colección.</p>
              {notify
                ? <a href={notify} target="_blank" rel="noopener noreferrer" className="btn btn-gold btn-lg">Avísame cuando abra</a>
                : <Link href="/colecciones" className="btn btn-gold btn-lg">Ver las demás colecciones</Link>}
            </div>
          ) : (
            <>
              <h2 className="col-heading">Autores registrados</h2>
              <p className="col-hint">Toca un autor para ver solo sus obras. Tócalo otra vez para ver todas.</p>
              <ul className="col-authors">
                {authors.map((a) => {
                  const active = author?.key === a.key;
                  return (
                    <li key={a.key}>
                      <Link
                        href={href({ autor: active ? undefined : a.key, tipo: type })}
                        className="col-author"
                        aria-current={active ? "true" : undefined}
                        scroll={false}
                      >
                        {a.photo_url
                          ? <img src={a.photo_url} alt="" loading="lazy" />
                          : <span className="col-author-initials" aria-hidden="true">{initials(a.name)}</span>}
                        <strong>{a.name}</strong>
                        <small>{a.total === 1 ? "1 obra" : `${a.total} obras`}</small>
                      </Link>
                    </li>
                  );
                })}
              </ul>

              <h2 className="col-heading" id="obras">{types.length ? "Tipos de obra disponibles" : "Obras de la colección"}</h2>
              {types.length ? (
                <ul className="col-types">
                  <li>
                    <Link href={href({ autor: author?.key })} className="col-type" aria-current={!type ? "true" : undefined} scroll={false}>Todos</Link>
                  </li>
                  {types.map((t) => (
                    <li key={t}>
                      <Link href={href({ autor: author?.key, tipo: t })} className="col-type" aria-current={type === t ? "true" : undefined} scroll={false}>{t}</Link>
                    </li>
                  ))}
                </ul>
              ) : null}

              {visible.length ? (
                <div className="blk-works">
                  {visible.map((w) => <ArtworkCard key={w.id} artwork={w} />)}
                </div>
              ) : (
                <div className="col-empty">
                  <p>No hay obras con esa combinación. Prueba con otro autor u otro tipo.</p>
                  <Link href={href({})} className="btn btn-gold btn-lg" scroll={false}>Ver todas las obras</Link>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
