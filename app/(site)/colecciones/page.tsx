import type { Metadata } from "next";
import { CollectionGrid } from "@/components/collections/CollectionGrid";
import { getCollections } from "@/lib/content";
import "@/components/catalog/catalog.css";

export const metadata: Metadata = {
  title: "Colecciones de autor",
  description: "Obra única de artistas del Cusco, agrupada por trayectoria: grandes maestros, en ascenso, nuevos talentos y autodidactas.",
};

export default async function CollectionsPage() {
  const collections = await getCollections();

  return (
    <>
      <section className="cat-head">
        <div className="wrap">
          <div className="eyebrow">Obra única, venta bajo pedido</div>
          <h1>Colecciones de autor</h1>
          <p>Agrupamos a los artistas por trayectoria. El artista conserva cada obra hasta que se vende, y todas llevan código ArtHub y registro de procedencia.</p>
        </div>
      </section>
      <section className="cat-body">
        <div className="wrap">
          {collections?.length
            ? <CollectionGrid collections={collections} headingLevel={2} />
            : <p className="muted">No pudimos cargar las colecciones. Vuelve a intentarlo en unos minutos.</p>}
        </div>
      </section>
    </>
  );
}
