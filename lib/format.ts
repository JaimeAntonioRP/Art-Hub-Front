import type { Artwork } from "@/lib/api";

/**
 * Precio de la obra en su moneda, o "Consultar precio" cuando no se publica. Una obra
 * que no está a la venta nunca dice "Consultar precio": sería contradictorio.
 */
export function formatArtworkPrice(
  a: Pick<Artwork, "price" | "currency" | "show_price"> & { is_sample?: boolean | null; availability?: string },
): string {
  if (a.is_sample) return "Dominio público, no a la venta";
  if (a.availability === "no_venta") return "No a la venta";
  if (a.availability === "vendida") return "Vendida";
  if (!a.show_price || a.price === null) return "Consultar precio";
  return new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: a.currency,
    maximumFractionDigits: 0,
  }).format(Number(a.price));
}

/** Importe en su moneda: «S/ 280», «US$ 8,200». */
export function formatMoney(amount: number | string, currency: string): string {
  return new Intl.NumberFormat("es-PE", { style: "currency", currency, maximumFractionDigits: 0 }).format(Number(amount));
}

/** Material de la obra: «Óleo sobre lienzo». Si la técnica ya nombra el soporte, no lo repite. */
export function formatArtworkMaterial(a: { technique?: string | null; support?: string | null }): string | null {
  if (!a.technique || !a.support) return a.technique || a.support || null;
  if (/\ssobre\s/i.test(a.technique)) return a.technique;
  return `${a.technique} sobre ${a.support.charAt(0).toLowerCase()}${a.support.slice(1)}`;
}

/** Año de la obra; «c. 1830» cuando la fuente solo da la década o el siglo. */
export function formatArtworkYear(a: { year?: number | null; year_circa?: boolean }): string | null {
  if (!a.year) return null;
  return a.year_circa ? `c. ${a.year}` : String(a.year);
}
