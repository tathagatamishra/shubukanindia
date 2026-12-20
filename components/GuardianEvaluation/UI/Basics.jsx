"use client";
import React from "react";

export function Card({ title, children, className = "", style }) {
  return (
    <div className={`g-card ${className}`} style={style}>
      {title ? <h2 className="g-h3">{title}</h2> : null}
      {children}
    </div>
  );
}

export function Divider() {
  return <hr className="g-divider" />;
}

// A form section: a divider, the section title and its small instruction.
// Lists the required answers still missing after a failed submit.
export function SectionHeading({ id, title, instruction, missingFields = [], first = false }) {
  const incomplete = missingFields.length > 0;
  return (
    <div className={`g-section-head ${first ? "is-first" : ""} ${incomplete ? "is-incomplete" : ""}`}>
      {!first ? <hr className="g-divider" /> : null}
      <h2 id={id} tabIndex={id ? -1 : undefined} aria-describedby={incomplete ? `${id}-missing` : undefined} className="g-h2">
        {title}
      </h2>
      {instruction ? <p className="g-small g-muted">{instruction}</p> : null}
      {incomplete && (
        <details className="g-missing" open>
          <summary id={`${id}-missing`}>
            {missingFields.length} required {missingFields.length === 1 ? "answer" : "answers"} missing
          </summary>
          <ul>
            {missingFields.map((label) => (
              <li key={label}>{label}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

// home: the labels used on learner cards ("Not started", "Draft saved");
// otherwise the form's own labels ("Pending", "Draft", "Submitted").
export function StatusBadge({ status, home = false }) {
  const cls = status === "submitted" ? "g-badge--green" : status === "draft" ? "g-badge--amber" : "";
  const label =
    status === "submitted" ? "Submitted" : status === "draft" ? (home ? "Draft saved" : "Draft") : home ? "Not started" : "Pending";
  return <span className={`g-badge ${cls}`}>{label}</span>;
}

export function WindowBadge({ status }) {
  const cls = status === "open" ? "g-badge--green" : status === "scheduled" ? "g-badge--amber" : "";
  const label = status === "open" ? "Open" : status === "scheduled" ? "Scheduled" : "Closed";
  return <span className={`g-badge ${cls}`}>{label}</span>;
}
