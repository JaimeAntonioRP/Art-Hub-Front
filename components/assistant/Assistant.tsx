"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import type { SiteData } from "@/lib/content";
import "./assistant.css";

/**
 * Botón flotante del asistente. Solo esto llega con la página: el panel y las reglas
 * se descargan al primer clic (next/dynamic) y corren en el navegador del visitante.
 */
const AssistantPanel = dynamic(() => import("./AssistantPanel"), { ssr: false });

export function Assistant({ contact }: { contact: SiteData["contact"] }) {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);

  const close = () => {
    setOpen(false);
    launcher.current?.focus();
  };

  return (
    <>
      {loaded ? <AssistantPanel open={open} onClose={close} contact={contact} /> : null}
      <button
        ref={launcher}
        type="button"
        className={`asst-launcher${open ? " is-open" : ""}`}
        aria-expanded={open}
        aria-controls="asst-panel"
        aria-label={open ? "Cerrar el asistente" : "Abrir el asistente de ArtHub"}
        onClick={() => { setLoaded(true); setOpen((v) => !v); }}
      >
        {open ? (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        ) : (
          <>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 5h16v11H9l-5 4z" />
              <circle cx="9" cy="10.5" r="0.6" fill="currentColor" /><circle cx="12" cy="10.5" r="0.6" fill="currentColor" /><circle cx="15" cy="10.5" r="0.6" fill="currentColor" />
            </svg>
            <span className="asst-launcher-label">¿Te ayudo?</span>
          </>
        )}
      </button>
    </>
  );
}
