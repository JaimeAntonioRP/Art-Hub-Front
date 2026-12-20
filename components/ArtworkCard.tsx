import Link from "next/link";
import { AVAILABILITY_LABEL } from "@/lib/api";
import type { FeaturedArtwork } from "@/lib/content";
import { formatArtworkMaterial, formatArtworkPrice } from "@/lib/format";
import "@/components/blocks/blocks.css";

/** Tarjeta de obra sin caja: la imagen manda. Se usa en la portada, el catálogo y la ficha. */
export function ArtworkCard({ artwork }: { artwork: FeaturedArtwork }) {
  return (
    <Link href={`/obras/${artwork.id}`} className="blk-work">
      <div className="blk-work-img">
        {artwork.image_url ? <img src={artwork.image_url} alt={artwork.title} loading="lazy" /> : null}
        {/* Solo los estados que cambian lo que puede hacer el visitante; «no a la venta» ya lo dice el precio. */}
        {artwork.is_sample ? (
          <span className="blk-work-badge is-sample">Obra de muestra</span>
        ) : artwork.availability === "reservada" || artwork.availability === "vendida" ? (
          <span className="blk-work-badge">{AVAILABILITY_LABEL[artwork.availability]}</span>
        ) : null}
      </div>
      <span className="blk-work-artist">
        {artwork.artist_name}
        {artwork.artist_category ? <span className="blk-work-category">{artwork.artist_category.name}</span> : null}
      </span>
      <h3 className="serif">{artwork.title}</h3>
      <span className="blk-work-meta">{[formatArtworkMaterial(artwork), artwork.dimensions].filter(Boolean).join(" · ")}</span>
      <strong className={`blk-work-price${artwork.is_sample || artwork.availability !== "disponible" ? " is-off" : ""}`}>
        {formatArtworkPrice(artwork)}
      </strong>
    </Link>
  );
}
