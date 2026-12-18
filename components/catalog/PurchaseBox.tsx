"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { API_BASE, type PurchaseOffer } from "@/lib/api";
import { formatMoney } from "@/lib/format";

const CONTACT_KEY = "arthub:contacto";

type Errors = Partial<Record<"name" | "email" | "phone" | "city" | "country" | "option_id" | "extras" | "message" | "consent" | "form", string>>;

/**
 * Compra con opciones (sin pago en línea): el comprador elige cómo recibe la obra, sus extras
 * y el país; deja sus datos y confirma el pedido. Le llega un correo con el resumen y el
 * equipo de ArtHub coordina el pago. El precio final lo calcula el servidor.
 */
export function PurchaseBox({ artworkId, offer }: { artworkId: number; offer: PurchaseOffer }) {
  const router = useRouter();
  const defaultOption = offer.options.find((o) => o.is_default) ?? offer.options[0];
  const [optionId, setOptionId] = useState(defaultOption.id);
  const [extras, setExtras] = useState<number[]>([]);
  const [country, setCountry] = useState(offer.home_country);
  const [step, setStep] = useState<"choose" | "details">("choose");
  const [errors, setErrors] = useState<Errors>({});
  const [sending, setSending] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  const abroad = country !== offer.home_country;
  const option = offer.options.find((o) => o.id === optionId) ?? defaultOption;
  const money = (n: number) => formatMoney(n, offer.currency);

  // Fuera del Perú solo van las presentaciones que viajan en tubo: si la elegida no, se cambia.
  useEffect(() => {
    if (abroad && !option.ships_international) {
      const fallback = offer.options.find((o) => o.ships_international);
      if (fallback) setOptionId(fallback.id);
    }
  }, [abroad, option, offer.options]);

  useEffect(() => setExtras(option.extras.map(() => 0)), [option]);

  const total = useMemo(() => {
    const extrasPrice = option.extras.reduce((sum, g, i) => sum + (g.choices[extras[i] ?? 0]?.price ?? 0), 0);
    return offer.base_price + option.price + extrasPrice;
  }, [offer.base_price, option, extras]);

  // Datos de contacto recordados de una compra o solicitud anterior en este dispositivo.
  useEffect(() => {
    if (step !== "details" || !form.current) return;
    try {
      const saved = JSON.parse(localStorage.getItem(CONTACT_KEY) ?? "null") as Record<string, string> | null;
      for (const field of ["name", "email", "phone"]) {
        const input = form.current.elements.namedItem(field) as HTMLInputElement | null;
        if (input && !input.value && saved?.[field]) input.value = saved[field];
      }
      (form.current.elements.namedItem("name") as HTMLInputElement | null)?.focus();
    } catch {
      // sin almacenamiento local: el formulario queda vacío
    }
  }, [step]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setSending(true);
    setErrors({});
    try {
      const res = await fetch(`${API_BASE}/artworks/${artworkId}/orders`, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, consent: data.consent === "on", country, option_id: optionId, extras }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok) {
        try {
          localStorage.setItem(CONTACT_KEY, JSON.stringify({ name: data.name, email: data.email, phone: data.phone }));
        } catch {
          // sin almacenamiento local: no se recuerda, y no pasa nada
        }
        router.push(`/pedidos/${body.token}`);
        return;
      }
      if (res.status === 422 && body.errors) {
        const next: Errors = {};
        for (const [field, messages] of Object.entries(body.errors as Record<string, string[]>)) {
          next[field.split(".")[0] as keyof Errors] = messages[0];
        }
        setErrors(next);
        if (next.option_id || next.country || next.extras) setStep("choose");
      } else if (res.status === 429) {
        setErrors({ form: "Hiciste varios intentos seguidos. Espera un minuto y vuelve a intentarlo." });
      } else {
        setErrors({ form: body.message || "No pudimos registrar el pedido. Intenta de nuevo o escríbenos." });
      }
    } catch {
      setErrors({ form: "No hay conexión con ArtHub. Revisa tu internet e intenta de nuevo." });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="buy">
      <p className="buy-price">
        <strong>{money(offer.base_price)}</strong>
        <span>precio de la obra, sin marco</span>
      </p>

      <fieldset className="buy-options">
        <legend>¿Cómo quieres recibirla?</legend>
        {offer.options.map((o) => {
          const blocked = abroad && !o.ships_international;
          const checked = o.id === optionId;
          return (
            <label key={o.id} className="buy-option" data-checked={checked || undefined} data-disabled={blocked || undefined}>
              <input type="radio" name="presentation" value={o.id} checked={checked} disabled={blocked}
                onChange={() => setOptionId(o.id)} />
              <strong>{o.name}</strong>
              <span className={o.price > 0 ? undefined : "is-included"}>
                {o.price > 0 ? `+ ${money(o.price)}` : "Incluido"}
                {!o.ships_international ? " · solo Perú" : ""}
              </span>
              {o.description ? <small>{o.description}</small> : null}
            </label>
          );
        })}
      </fieldset>
      {errors.option_id ? <em className="req-error" role="alert">{errors.option_id}</em> : null}

      {option.extras.length ? (
        <div className="buy-extras">
          <p>Para «{option.name}»:</p>
          <div>
            {option.extras.map((group, i) => (
              <label key={group.name} className="buy-select">
                <span>{group.name}</span>
                <select value={extras[i] ?? 0} onChange={(e) => setExtras((prev) => prev.map((v, j) => (j === i ? Number(e.target.value) : v)))}>
                  {group.choices.map((c, j) => (
                    <option key={c.name} value={j}>{c.name}{c.price > 0 ? ` (+ ${money(c.price)})` : ""}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </div>
      ) : null}

      <label className="buy-select buy-country">
        <span>Envío a</span>
        <select value={country} onChange={(e) => setCountry(e.target.value)}>
          {offer.countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
      </label>
      {errors.country ? <em className="req-error" role="alert">{errors.country}</em> : null}

      {(abroad ? offer.notes.international : offer.notes.peru) ? (
        <p className="buy-note" role="note">{abroad ? offer.notes.international : offer.notes.peru}</p>
      ) : null}

      {step === "choose" ? (
        <>
          <button type="button" className="btn btn-dark btn-lg buy-cta" onClick={() => setStep("details")}>
            Comprar · {money(total)} + envío
          </button>
          <p className="buy-help">
            {offer.notes.shipping} <Link href="/como-funciona">¿Cómo llega tu obra?</Link>
          </p>
        </>
      ) : (
        <form ref={form} className="buy-form" onSubmit={submit} noValidate>
          <div className="buy-summary">
            <span>{option.name}{option.extras.length ? ` (${option.extras.map((g, i) => g.choices[extras[i] ?? 0]?.name).join(", ")})` : ""}</span>
            <strong>{money(total)} + envío</strong>
          </div>
          <div className="req-row">
            <Field name="name" label="Nombre" autoComplete="name" error={errors.name} />
            <Field name="email" label="Correo" type="email" autoComplete="email" error={errors.email} hint="Ahí te llega la confirmación" />
          </div>
          <div className="req-row">
            <Field name="phone" label="Teléfono o WhatsApp" type="tel" autoComplete="tel" error={errors.phone} optional />
            <Field name="city" label="Ciudad" autoComplete="address-level2" error={errors.city} optional />
          </div>
          <label className="req-field">
            <span>Mensaje <small>(opcional)</small></span>
            <textarea name="message" rows={3} placeholder="Algún detalle de la entrega o una pregunta." />
          </label>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="sr-only" aria-hidden="true" />
          <label className="req-consent">
            <input type="checkbox" name="consent" aria-invalid={errors.consent ? true : undefined} />
            <span>Acepto que ArtHub use estos datos solo para gestionar mi pedido.</span>
          </label>
          {errors.consent ? <em className="req-error" role="alert">{errors.consent}</em> : null}
          {errors.form ? <em className="req-error" role="alert">{errors.form}</em> : null}
          <button type="submit" className="btn btn-dark btn-lg buy-cta" disabled={sending}>
            {sending ? "Enviando pedido…" : "Confirmar pedido"}
          </button>
          <p className="buy-help">
            No pagas nada en la web: te llega un correo con el resumen y te escribimos para coordinar el pago.{" "}
            <button type="button" className="buy-back" onClick={() => setStep("choose")}>Cambiar opciones</button>
          </p>
        </form>
      )}
    </div>
  );
}

function Field({ name, label, type = "text", autoComplete, error, hint, optional }: {
  name: string; label: string; type?: string; autoComplete?: string; error?: string; hint?: string; optional?: boolean;
}) {
  return (
    <label className="req-field">
      <span>{label}{optional ? <small> (opcional)</small> : null}</span>
      <input name={name} type={type} autoComplete={autoComplete} aria-invalid={error ? true : undefined} />
      {error ? <em className="req-error" role="alert">{error}</em> : hint ? <small>{hint}</small> : null}
    </label>
  );
}
