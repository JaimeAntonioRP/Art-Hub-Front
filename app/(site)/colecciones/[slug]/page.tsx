import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArtworkCard } from "@/components/ArtworkCard";
import { CollectionStatus } from "@/components/collections/CollectionGrid";
import { catalogHref, getCatalog } from "@/lib/catalog";
import { getCollections } from "@/lib/content";
import "@/components/catalog/catalog.css";
import "@/components/collections/collections.css";

type Props = { params: Promise<{ slug: string }> };

async function findCollection({ params }: Props) {
  const { slug } = await params;
  const collections = await getCollections();
  // Si la API no responde es un error temporal, no una página inexistente.
  if (!collections) throw new Error("No se pudieron cargar las colecciones.");
  return collections.find((c) => c.slug === slug);
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const collection = await findCollection(props);
  return collection ? { title: collection.name, description: collection.description ?? undefined } : {};
}

/** Sala de una colección: su presentación y sus obras publicadas. */
export default async function CollectionPage(props: Props) {
  const collection = await findCollection(props);
  if (!collection) notFound();

  const catalog = collection.total_obras > 0 ? await getCatalog({ category: collection.slug }) : null;
  const open = collection.status === "disponible";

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
            <div><dt>Venta</dt><dd>Obra única, bajo pedido</dd></div>
            <div><dt>Respaldo</dt><dd>Código ArtHub y registro de procedencia</dd></div>
          </dl>
        </div>
      </section>

      <section className="cat-body">
        <div className="wrap">
          {catalog?.data.length ? (
            <>
              <div className="blk-works">
                {catalog.data.map((a) => <ArtworkCard key={a.id} artwork={a} />)}
              </div>
              {catalog.meta.last_page > 1 ? (
                <div className="blk-center">
                  <Link href={catalogHref({ category: collection.slug })} className="btn btn-gold btn-lg">Ver las {catalog.meta.total} obras</Link>
                </div>
              ) : null}
            </>
          ) : collection.total_obras > 0 ? (
            <div className="col-empty">
              <h2>No pudimos cargar las obras</h2>
              <p>Vuelve a intentarlo en unos minutos.</p>
            </div>
          ) : (
            <div className="col-empty">
              <h2>{open ? "Estamos publicando las primeras obras" : "Próximamente"}</h2>
              <p>{open
                ? "Las obras de esta colección aparecerán aquí apenas terminen su revisión."
                : "Estamos reuniendo a los artistas de esta colección. Sus obras aparecerán aquí cuando estén listas."}</p>
              <Link href="/colecciones" className="btn btn-gold btn-lg">Ver las demás colecciones</Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
