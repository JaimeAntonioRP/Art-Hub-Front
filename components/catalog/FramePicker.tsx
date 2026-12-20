"use client";

import { useEffect, useState } from "react";
import type { FrameOption } from "@/lib/api";
import { useFrame } from "./FrameContext";
import { FramedImage, FrameSides, hasFrame } from "./FramedImage";

type Props<T extends FrameOption> = {
  options: T[];
  value: number;
  onChange: (id: number) => void;
  hint: string;
  /** Precio y restricciones; en la vista previa sin compra no se muestra nada. */
  price?: (option: T) => { label: string; included: boolean };
  disabled?: (option: T) => boolean;
};

/** Selector «Elegir marco»: cada acabado con su muestra. Lo elegido se dibuja sobre la foto. */
export function FramePicker<T extends FrameOption>({ options, value, onChange, hint, price, disabled }: Props<T>) {
  const { frame, setFrame, imageUrl, longSideCm } = useFrame();
  const selected = options.find((o) => o.id === value);

  useEffect(() => {
    if (selected) setFrame(selected);
  }, [selected, setFrame]);

  return (
    <fieldset className="buy-options fr-picker">
      <legend>Elegir marco</legend>
      <p className="fr-hint">{hint}</p>

      {/* En el celular la foto queda arriba, fuera de la vista: se repite en pequeño junto a las opciones. */}
      {imageUrl ? (
        <div className="fr-mini" aria-hidden="true">
          <FramedImage src={imageUrl} alt="" style={frame?.frame_style} longSideCm={longSideCm} />
        </div>
      ) : null}

      {options.map((o) => {
        const blocked = disabled?.(o) ?? false;
        const cost = price?.(o);
        return (
          <label key={o.id} className="buy-option fr-option" data-checked={o.id === value || undefined} data-disabled={blocked || undefined}>
            <input type="radio" name="presentation" value={o.id} checked={o.id === value} disabled={blocked} onChange={() => onChange(o.id)} />
            <Swatch option={o} />
            <strong>{o.name}</strong>
            {cost ? <span className={cost.included ? "is-included" : undefined}>{cost.label}</span> : null}
            {o.description ? <small>{o.description}</small> : null}
          </label>
        );
      })}
    </fieldset>
  );
}

/** Obras que no se compran en línea: solo se prueba cómo se verían. */
export function FramePreview({ options }: { options: FrameOption[] }) {
  const [value, setValue] = useState(options[0].id);
  return (
    <div className="buy">
      <FramePicker options={options} value={value} onChange={setValue} hint="Prueba cómo se vería con cada acabado. Vista previa referencial." />
    </div>
  );
}

function Swatch({ option }: { option: FrameOption }) {
  if (option.image_url) return <img className="fr-swatch" src={option.image_url} alt="" loading="lazy" />;
  if (hasFrame(option.frame_style)) {
    return (
      <i className="fr-swatch" aria-hidden="true">
        <i className={`fr fr--${option.frame_style}`}><i className="fr-canvas" /><FrameSides /></i>
      </i>
    );
  }
  return (
    <i className="fr-swatch is-plain" aria-hidden="true">
      <svg viewBox="0 0 48 48"><g transform="rotate(-35 24 24)"><rect x="5" y="18" width="38" height="12" rx="2" /><path d="M11 18v12M37 18v12" /></g></svg>
    </i>
  );
}
