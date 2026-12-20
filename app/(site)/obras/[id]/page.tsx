import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArtworkCard } from "@/components/ArtworkCard";
import { ArtworkGallery } from "@/components/catalog/ArtworkGallery";
import { FrameProvider } from "@/components/catalog/FrameContext";
import { FramePreview } from "@/components/catalog/FramePicker";
import { PurchaseBox } from "@/components/catalog/PurchaseBox";
import { RequestForm } from "@/components/catalog/RequestForm";
import { WallView } from "@/components/catalog/WallView";
import { Paragraphs } from "@/components/blocks/shared";
import { AVAILABILITY_LABEL, type ArtworkDetail } from "@/lib/api";
import { getArtwork } from "@/lib/catalog";
import { formatArtworkMaterial, formatArtworkPrice, formatArtworkYear } from "@/lib/format";
import "@/components/catalog/catalog.css";
import "@/components/catalog/artwork.css";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const artwork = await getArtwork(Number((await params).id));
  if (!artwork) return {};

  const description = artwork.description?.slice(0, 160)
    ?? [artwork.artist_name, formatArtworkMaterial(artwork), artwork.dimensions].filter(Boolean).join(" · ");

  return {
    title: `${artwork.title} · ${artwork.artist_name}`,
    description,
    openGraph: artwork.image_url ? { images: [{ url: artwork.image_url, alt: artwork.title }] } : undefined,
  };
}

/** Ficha pública de una obra (§13) con su solicitud comercial (§14). */
export default async function ArtworkPage({ params, searchParams }: { params: Params; searchParams: Promise<{ ar?: string }> }) {
  const artwork = await getArtwork(Number((await params).id));
  const openWallView = (await searchParams).ar === "1"; // llega desde el QR de «Ver en mi pared»
  if (!artwork) notFound();

  const canBuy = !artwork.is_sample && (artwork.availability === "disponible" || artwork.availability === "reservada");
  const sample = Boolean(artwork.is_sample); // obra de muestra de dominio público: solo se exhibe
  const artist = artwork.artist;
  const purchase = artwork.purchase ?? null; // compra directa con opciones (obra disponible con precio)

  return (
    <>
      <section className="art-top">
        <div className="wrap">
          <nav className="art-crumbs" aria-label="Ruta">
            <Link href="/obras">Colección</Link>
            {artist?.has_page ? <><span aria-hidden="true">/</span><Link href={`/artistas/${artist.slug}`}>{artist.name}</Link></> : null}
            <span aria-hidden="true">/</span>
            <span aria-current="page">{artwork.title}</span>
          </nav>

          <FrameProvider
            imageUrl={(artwork.images.find((i) => i.is_primary) ?? artwork.images[0])?.url ?? null}
            longSideCm={Math.max(Number(artwork.height_cm) || 0, Number(artwork.width_cm) || 0) || null}
          >
          <div className="art-layout">
            <ArtworkGallery title={artwork.title} images={artwork.images} modelUrl={artwork.model_3d_url} />

            <div className="art-info">
              {artist?.has_page
                ? <Link href={`/artistas/${artist.slug}`} className="art-artist">{artwork.artist_name}</Link>
                : <span className="art-artist">{artwork.artist_name}</span>}
              {artist?.category ? <span className="art-category">{artist.category.name}</span> : null}
              <h1>{artwork.title}</h1>
              <p className="art-sub">{[formatArtworkMaterial(artwork), formatArtworkYear(artwork)].filter(Boolean).join(", ")}</p>

              {purchase ? (
                <PurchaseBox artworkId={artwork.id} offer={purchase} />
              ) : sample ? (
                <div className="art-sample">
                  <strong>Obra de muestra · dominio público</strong>
                  <span>Se exhibe como referencia: no está a la venta ni forma parte del registro de ArtHub.</span>
                </div>
              ) : (
                <div className="art-buy">
                  <strong className="art-price">{formatArtworkPrice(artwork)}</strong>
                  <span className={`art-status is-${artwork.availability}`}>{AVAILABILITY_LABEL[artwork.availability]}</span>
                </div>
              )}
              {!purchase && artwork.images.length && artwork.frame_preview?.length ? <FramePreview options={artwork.frame_preview} /> : null}
              <div className="art-ctas">
                {!sample && !purchase ? (
                  <a href="#solicitud" className="btn btn-gold btn-lg">
                    {canBuy ? "Me interesa esta obra" : "Pedir información"}
                  </a>
                ) : null}
                {artwork.certificate?.verification_token && artwork.certificate.status === "vigente" ? (
                  <Link href={`/verificar/${artwork.certificate.verification_token}`} className="btn btn-outline-dark btn-lg">
                    Ver el certificado
                  </Link>
                ) : null}
                {artwork.ar_model_url ? (
                  <WallView modelUrl={artwork.ar_model_url} qrUrl={artwork.ar_qr_url} title={artwork.title}
                    poster={artwork.image_url} size={artwork.dimensions ?? null} autoOpen={openWallView} />
                ) : null}
              </div>
              {!sample && !purchase ? <p className="art-trust">Expediente revisado por ArtHub. Sin pagos en línea: un asesor te acompaña en la compra.</p> : null}

              <Details artwork={artwork} />

              {artwork.description ? (
                <div className="art-text">
                  <h2>Sobre la obra</h2>
                  <Paragraphs text={artwork.description} />
                </div>
              ) : null}
              {artwork.history_notes ? (
                <div className="art-text">
                  <h2>Historia y procedencia</h2>
                  <Paragraphs text={artwork.history_notes} />
                </div>
              ) : null}
            </div>
          </div>
          </FrameProvider>
        </div>
      </section>

      {!sample ? (
      <section id="solicitud" className="art-request">
        <div className="wrap art-request-grid">
          <div>
            <div className="eyebrow">Solicitud</div>
            <h2>{purchase ? "¿Tienes dudas sobre esta obra?" : canBuy ? "¿Te interesa esta obra?" : "¿Quieres saber más?"}</h2>
            <p>
              Déjanos tus datos y un asesor de ArtHub te escribirá para resolver tus dudas
              {canBuy && !purchase ? ", reservarla y coordinar el pago y la entrega" : ""}. No cobramos nada por consultar.
            </p>
            <div className="art-request-work">
              {artwork.image_url ? <img src={artwork.image_url} alt="" /> : null}
              <div>
                <strong>{artwork.title}</strong>
                <span>{artwork.artist_name} · {artwork.code}</span>
              </div>
            </div>
          </div>
          <RequestForm artworkId={artwork.id} artworkTitle={artwork.title} canBuy={canBuy && !purchase} />
        </div>
      </section>
      ) : null}

      {artist ? (
        <section className="art-more">
          <div className="wrap">
            <div className="art-artist-card">
              {artist.photo_url ? <img src={artist.photo_url} alt={artist.name} /> : <span aria-hidden="true">{artist.name.charAt(0)}</span>}
              <div>
                <div className="eyebrow">El artista</div>
                <h2>{artist.name}</h2>
                <p>{[artist.specialty, artist.origin].filter(Boolean).join(" · ")}</p>
              </div>
              {artist.has_page ? <Link href={`/artistas/${artist.slug}`} className="blk-more">Ver perfil →</Link> : null}
            </div>

            {artwork.related.length ? (
              <>
                <div className="blk-row-head">
                  <h2>Más obras de {artist.name}</h2>
                  {artist.has_page ? <Link href={`/obras?artist=${artist.slug}`} className="blk-more">Ver todas →</Link> : null}
                </div>
                <div className="blk-works">
                  {artwork.related.map((a) => <ArtworkCard key={a.id} artwork={a} />)}
                </div>
              </>
            ) : null}
          </div>
        </section>
      ) : null}
    </>
  );
}

/** Ficha técnica: solo las filas con dato. */
function Details({ artwork }: { artwork: ArtworkDetail }) {
  const rows: [string, string | null | undefined][] = [
    ["Autor", artwork.is_sample ? artwork.artist_name : null],
    ["Código", artwork.is_sample ? null : artwork.code],
    ["Técnica", artwork.technique],
    ["Soporte", artwork.support],
    ["Estilo", artwork.style],
    ["Medidas", artwork.dimensions],
    ["Peso", artwork.weight_kg ? `${Number(artwork.weight_kg)} kg` : null],
    ["Año", formatArtworkYear(artwork)],
    ["Licencia", artwork.license],
  ];

  return (
    <dl className="art-details">
      {artwork.source ? (
        <div>
          <dt>Fuente de la imagen</dt>
          <dd>{artwork.source_url
            ? <a href={artwork.source_url} target="_blank" rel="noopener noreferrer" className="art-source">{artwork.source} ↗</a>
            : artwork.source}</dd>
        </div>
      ) : null}
      {rows.filter(([, v]) => v).map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
