"use client";
import React, { useEffect, useId, useRef, useState } from "react";
import { FiPlus, FiMinus } from "react-icons/fi";
import { useTextScale, MIN_SCALE, MAX_SCALE, SCALE_STEP } from "../Context/FormFontSizeContext";

// Slider from a small A to a large A. Used in the header pop-up and on Account.
export function TextSizeSlider({ label = "Text size", showLabel = true }) {
  const { scale, setScale } = useTextScale();
  const id = useId();
  const fill = `${((scale - MIN_SCALE) / (MAX_SCALE - MIN_SCALE)) * 100}%`;
  return (
    <div className="g-textsize">
      {showLabel ? (
        <label htmlFor={id} className="g-bold">
          {label}
        </label>
      ) : null}
      <div className="g-textsize__row">
        <span className="g-textsize__a" style={{ fontSize: 13 }} aria-hidden="true">
          A
        </span>
        <input
          id={id}
          className="g-range"
          type="range"
          min={MIN_SCALE}
          max={MAX_SCALE}
          step={SCALE_STEP}
          value={scale}
          onChange={(e) => setScale(Number(e.target.value))}
          style={{ "--fill": fill }}
          aria-label={showLabel ? undefined : label}
          aria-valuetext={`${Math.round(scale * 100)}%`}
        />
        <span className="g-textsize__a" style={{ fontSize: 22 }} aria-hidden="true">
          A
        </span>
      </div>
    </div>
  );
}

// Header button: a capital A with + and − on its right. Opens the slider.
export default function TextSizeButton() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="g-pop-anchor notranslate" ref={ref}>
      <button
        type="button"
        className="g-tool g-textsize-btn"
        aria-label="Text size"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="g-textsize-btn__a" aria-hidden="true">
          A
        </span>
        <span className="g-textsize-btn__pm" aria-hidden="true">
          <FiPlus size={10} strokeWidth={2.4} />
          <FiMinus size={10} strokeWidth={2.4} style={{ height: 6 }} />
        </span>
      </button>
      {open ? (
        <div className="g-popover g-popover--textsize" role="dialog" aria-label="Text size">
          <TextSizeSlider />
        </div>
      ) : null}
    </div>
  );
}
