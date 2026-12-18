import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { getSite } from "@/lib/content";
import SiteNotFound from "./(site)/not-found";

/** Direcciones que no corresponden a ninguna página: el mismo aviso, con la cabecera y el pie del sitio. */
export default async function NotFound() {
  const site = await getSite();

  return (
    <>
      <SiteHeader site={site} />
      <SiteNotFound />
      <SiteFooter site={site} />
    </>
  );
}
