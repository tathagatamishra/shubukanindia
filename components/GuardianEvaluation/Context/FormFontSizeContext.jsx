"use client";
import React, { createContext, useContext, useEffect, useState } from "react";

// Text size for the whole Guardian Evaluation app. The value is a scale
// (1 = normal); GefRoot puts it on the page as --gef-scale and every font
// size in gef-ui.css is multiplied by it.
const STORAGE_KEY = "gef_text_scale";
export const MIN_SCALE = 0.85;
export const MAX_SCALE = 1.45;
export const SCALE_STEP = 0.05;
export const DEFAULT_SCALE = 1;

const TextScaleContext = createContext({ scale: DEFAULT_SCALE, setScale: () => {} });

export function FormFontSizeProvider({ children }) {
  const [scale, setScaleState] = useState(DEFAULT_SCALE);

  useEffect(() => {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    if (saved >= MIN_SCALE && saved <= MAX_SCALE) setScaleState(saved);
  }, []);

  const setScale = (value) => {
    const v = Math.min(MAX_SCALE, Math.max(MIN_SCALE, Math.round(value * 100) / 100));
    setScaleState(v);
    localStorage.setItem(STORAGE_KEY, String(v));
  };

  return <TextScaleContext.Provider value={{ scale, setScale }}>{children}</TextScaleContext.Provider>;
}

export function useTextScale() {
  return useContext(TextScaleContext);
}
