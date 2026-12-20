"use client";
import React, { useState } from "react";
import Sheet from "./Sheet";

// "Are you sure?" sheet. The red button names the action.
export default function ConfirmModal({ open, onClose, onConfirm, title = "Are you sure?", message, confirmLabel = "Confirm", cancelLabel = "Cancel", icon = null, variant = "primary" }) {
  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await onConfirm();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={submitting ? undefined : onClose}
      title={title}
      width={460}
      closable={!submitting}
      footer={
        <>
          <button type="button" className={`g-btn ${variant === "danger" ? "g-btn--danger" : "g-btn--primary"} g-btn--block`} onClick={handleConfirm} disabled={submitting}>
            {icon}
            {submitting ? "Please wait..." : confirmLabel}
          </button>
          <button type="button" className="g-btn g-btn--secondary g-btn--block" onClick={onClose} disabled={submitting}>
            {cancelLabel}
          </button>
        </>
      }
    >
      {message ? <p className="g-muted">{message}</p> : null}
    </Sheet>
  );
}
