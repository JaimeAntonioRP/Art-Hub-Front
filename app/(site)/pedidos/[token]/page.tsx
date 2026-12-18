import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { API_BASE, type Order } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import "@/components/catalog/artwork.css";
import "./order.css";

type Params = Promise<{ token: string }>;

export const metadata: Metadata = {
  title: "Tu pedido",
  robots: { index: false, follow: false }, // enlace privado del comprador
};

async function getOrder(token: string): Promise<Order | null> {
  const res = await fetch(`${API_BASE}/orders/${encodeURIComponent(token)}`, {
    headers: { Accept: "application/json" },
    cache: "no-store", // el estado cambia cuando el equipo confirma el pago
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API ${res.status} al cargar el pedido`);
  return (await res.json()) as Order;
}

/** Página privada del pedido: se llega después de comprar y desde el correo de confirmación. */
export default async function OrderPage({ params }: { params: Params }) {
  const order = await getOrder((await params).token);
  if (!order) notFound();

  const money = (n: number) => formatMoney(n, order.currency);
  const pending = order.status === "pendiente_pago";
  const steps: [Order["status"], string][] = [
    ["pendiente_pago", "Pedido recibido"],
    ["pago_confirmado", "Pago confirmado"],
    ["enviado", "En camino"],
    ["entregado", "Entregado"],
  ];
  const reached = steps.findIndex(([s]) => s === order.status);

  return (
    <main className="section order">
      <div className="wrap order-grid">
        <div>
          <p className="eyebrow">Pedido {order.code}</p>
          <h1>{pending ? `Gracias, ${order.buyer_name.split(" ")[0]}. Recibimos tu pedido` : order.status_label}</h1>
          {pending ? (
            <p className="order-lede">Te enviamos la confirmación a <strong>{order.buyer_email}</strong>. Guarda este enlace para ver cómo avanza tu pedido.</p>
          ) : null}

          {order.status === "cancelado" ? (
            <p className="order-cancelled">Este pedido fue cancelado. Si tienes dudas, responde al correo de confirmación.</p>
          ) : (
            <ol className="order-steps" aria-label="Estado del pedido">
              {steps.map(([status, label], i) => (
                <li key={status} data-done={i <= reached || undefined} aria-current={i === reached ? "step" : undefined}>{label}</li>
              ))}
            </ol>
          )}

          {pending ? (
            <section className="order-next">
              <h2>Cómo sigue</h2>
              {order.payment_instructions.split(/\n+/).filter(Boolean).map((p) => <p key={p}>{p}</p>)}
              {order.shipping_note ? <p>{order.shipping_note}</p> : null}
            </section>
          ) : null}
        </div>

        <aside className="order-card">
          <Link href={`/obras/${order.artwork.id}`} className="order-work">
            {order.artwork.image_url ? <img src={order.artwork.image_url} alt="" /> : null}
            <div>
              <strong>{order.artwork.title}</strong>
              <span>{order.artwork.artist_name} · {order.artwork.code}</span>
            </div>
          </Link>
          <dl className="order-lines">
            <div><dt>Obra</dt><dd>{money(order.base_price)}</dd></div>
            <div><dt>{order.presentation.name}</dt><dd>{order.presentation.price > 0 ? `+ ${money(order.presentation.price)}` : "Incluido"}</dd></div>
            {order.extras.map((e) => (
              <div key={e.group}><dt>{e.group}: {e.choice}</dt><dd>{e.price > 0 ? `+ ${money(e.price)}` : "Incluido"}</dd></div>
            ))}
            <div className="order-total"><dt>Total sin envío</dt><dd>{money(order.total)}</dd></div>
          </dl>
          <p className="order-ship">Envío a {order.city ? `${order.city}, ` : ""}{order.country_name}</p>
        </aside>
      </div>
    </main>
  );
}
