"use client";

import { createContext, useContext, useMemo, useState } from "react";
import type { FrameOption } from "@/lib/api";

type FrameState = {
  /** Acabado elegido; null hasta que el selector se monta. */
  frame: FrameOption | null;
  setFrame: (frame: FrameOption) => void;
  /** Foto principal y lado mayor de la obra (cm), para dibujar el marco a escala. */
  imageUrl: string | null;
  longSideCm: number | null;
};

const FrameContext = createContext<FrameState>({ frame: null, setFrame: () => {}, imageUrl: null, longSideCm: null });

/** Une la galería con el selector «Elegir marco» de la ficha. */
export function FrameProvider({ imageUrl, longSideCm, children }: Pick<FrameState, "imageUrl" | "longSideCm"> & { children: React.ReactNode }) {
  const [frame, setFrame] = useState<FrameOption | null>(null);
  const value = useMemo(() => ({ frame, setFrame, imageUrl, longSideCm }), [frame, imageUrl, longSideCm]);
  return <FrameContext value={value}>{children}</FrameContext>;
}

export const useFrame = () => useContext(FrameContext);
