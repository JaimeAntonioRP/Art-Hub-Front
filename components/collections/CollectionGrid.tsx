import Link from "next/link";
import type { Collection } from "@/lib/content";
import "./collections.css";

export function CollectionStatus({ status }: { status: Collection["status"] }) {
  return status === "disponible"
    ? <span className="col-status is-open">Disponible ahora</span>
    : <span className="col-status">Próximamente</span>;
}

/** Tarjetas de las colecciones de autor: portada y /colecciones. */
export function CollectionGrid({ collections, headingLevel }: { collections: Collection[]; headingLevel: 2 | 3 }) {
  const Heading = `h${headingLevel}` as "h2" | "h3";
  return (
    <ul className="col-grid">
      {collections.map((c) => (
        <li key={c.slug}>
          <Link href={`/colecciones/${c.slug}`} className="col-card" data-surface={c.theme === "noche" ? "dark" : undefined}>
            <div className="col-frame">
              {c.image_url
                ? <img src={c.image_url} alt="" loading="lazy" />
                : <span className="col-initial" aria-hidden="true">{c.name.charAt(0)}</span>}
            </div>
            <CollectionStatus status={c.status} />
            <Heading>{c.name}</Heading>
            {c.description ? <p>{c.description}</p> : null}
            {c.price_label ? (
              <span className="col-price"><small>Precio referencial</small>{c.price_label}</span>
            ) : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}
