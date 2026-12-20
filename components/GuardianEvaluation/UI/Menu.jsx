"use client";
import React, { useEffect, useRef, useState } from "react";
import { FiMoreVertical } from "react-icons/fi";

// ⋯ button with a small menu under it. items: [{ label, icon, onSelect, danger }]
export default function Menu({ items, label = "More actions" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="g-pop-anchor" ref={ref}>
      <button
        type="button"
        className="g-icon-btn"
        style={{ width: 36, height: 36, color: "var(--muted)" }}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <FiMoreVertical size={20} />
      </button>
      {open ? (
        <div className="g-popover g-menu" role="menu" style={{ top: "calc(100% + 4px)" }}>
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              role="menuitem"
              className={`g-menu__item ${it.danger ? "g-menu__item--danger" : ""}`}
              onClick={() => {
                setOpen(false);
                it.onSelect();
              }}
            >
              {it.icon}
              {it.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
