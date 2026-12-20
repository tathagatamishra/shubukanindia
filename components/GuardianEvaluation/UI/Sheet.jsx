"use client";
import React, { useEffect, useRef } from "react";
import { FiX } from "react-icons/fi";

// Bottom sheet on phones, centred dialog on desktop (see .g-sheet in gef-ui.css).
export default function Sheet({ open, onClose, title, width, children, footer, closable = true, labelledBy, headerAction = null, className = "" }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape" && closable) onClose?.();
    };
    window.addEventListener("keydown", onKey);
    ref.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, closable, onClose]);

  if (!open) return null;

  return (
    <div className="g-scrim" onClick={closable ? onClose : undefined}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={labelledBy ? undefined : title}
        aria-labelledby={labelledBy}
        className={`g-sheet ${className}`}
        style={width ? { "--sheet-w": `${width}px` } : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="g-sheet__handle" aria-hidden="true" />
        {title ? (
          <div className="g-sheet__head">
            <h2>{title}</h2>
            {headerAction}
            {closable ? (
              <button type="button" className="g-icon-btn" onClick={onClose} aria-label="Close">
                <FiX size={22} />
              </button>
            ) : null}
          </div>
        ) : null}
        {children}
        {footer ? <div className="g-sheet__foot">{footer}</div> : null}
      </div>
    </div>
  );
}
