"use client";

import { useCallback, useState } from "react";
import type { FrameStyle } from "@/lib/api";
import "./frames.css";

/** Ancho real del marco visto de frente, en cm. «Tubo» va sin marco. */
const FRAME_CM: Record<Exclude<FrameStyle, "tubo">, number> = {
  bastidor: 3, flotante: 2.5, filete: 6, nogal: 5, dorado: 8, textil: 6.5,
};

export const hasFrame = (style: FrameStyle | null | undefined): style is Exclude<FrameStyle, "tubo"> => Boolean(style && style in FRAME_CM);

/** Los cuatro lados del marco, cortados a 45°. El dibujo de cada estilo está en frames.css. */
export function FrameSides() {
  return (
    <>
      <i className="fr-side is-top" /><i className="fr-side is-right" /><i className="fr-side is-bottom" /><i className="fr-side is-left" />
    </>
  );
}

/**
 * Foto de la obra con el marco dibujado alrededor. Se usa la proporción de la foto, no la de
 * las medidas cargadas: en algunas obras alto y ancho están intercambiados.
 */
export function FramedImage({ src, alt, style, longSideCm }: { src: string; alt: string; style: FrameStyle | null | undefined; longSideCm: number | null }) {
  const [ratio, setRatio] = useState<number | null>(null);
  const measure = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth) setRatio(img.naturalWidth / img.naturalHeight);
  }, []);

  const framed = hasFrame(style) && ratio !== null;
  const img = <img ref={measure} src={src} alt={alt} className={framed ? "fr-img" : undefined} onLoad={(e) => measure(e.currentTarget)} />;
  if (!framed) return <span className="fr-none">{img}</span>;

  // En piezas muy chicas o muy grandes se limita, para que el marco se vea sin tapar la obra.
  const side = Math.min(0.15, Math.max(0.035, FRAME_CM[style] / (longSideCm || 80)));
  const [w, h] = ratio >= 1 ? [1, 1 / ratio] : [ratio, 1];
  const vars = { "--q": side / (w + 2 * side), "--r": (w + 2 * side) / (h + 2 * side) } as React.CSSProperties;

  return (
    <span className={`fr fr--${style}`} style={vars}>
      {img}
      <FrameSides />
    </span>
  );
}
