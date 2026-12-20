"use client";
import React, { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { FiCalendar, FiCheck, FiEye, FiEyeOff } from "react-icons/fi";
import { DatePopover } from "./Calendar";

// Lets the inputs below render as plain wrapped text in a read-only
// submitted form, instead of disabled controls that clip long answers.
const ReadOnlyContext = createContext(false);
export const ReadOnlyProvider = ReadOnlyContext.Provider;
export const useReadOnly = () => useContext(ReadOnlyContext);

// Label, the control, then an optional hint or error. `optional` puts a
// small "Optional" on the right of the label; required fields get no mark.
export function Field({ label, htmlFor, optional, hint, error, children, className = "" }) {
  return (
    <div className={`g-field ${className}`}>
      {label ? (
        <label className="g-field__label" htmlFor={htmlFor}>
          <span>{label}</span>
          {optional ? <span className="g-field__optional">Optional</span> : null}
        </label>
      ) : null}
      {children}
      {hint ? <span className="g-field__hint">{hint}</span> : null}
      {error ? (
        <span className="g-field__error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}

function Answer({ text, placeholder }) {
  return text ? <div className="g-answer">{text}</div> : <div className="g-answer g-answer--empty">{placeholder || "—"}</div>;
}

// ---------- date helpers (ISO "yyyy-mm-dd" <-> visible "dd/mm/yyyy") ----------
export function isoToDisplay(iso) {
  if (!iso) return "";
  const [y, m, d] = String(iso).slice(0, 10).split("-");
  if (!y || !m || !d) return "";
  return `${d}/${m}/${y}`;
}

function displayToIso(display) {
  const match = display.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return "";
  const [, d, m, y] = match;
  const month = Number(m);
  if (month < 1 || month > 12) return "";
  const daysInMonth = new Date(Number(y), month, 0).getDate();
  if (Number(d) < 1 || Number(d) > daysInMonth) return "";
  return `${y}-${m}-${d}`;
}

// Always shows dd/mm/yyyy. Typing works; the calendar button opens a calendar
// in the site's colours right under the field.
function DateField({ value, onChange, id, className = "", placeholder = "dd/mm/yyyy", ...rest }) {
  const [text, setText] = useState(() => isoToDisplay(value));
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => setText(isoToDisplay(value)), [value]);

  const handleText = (e) => {
    const digits = e.target.value.replace(/\D/g, "").slice(0, 8);
    let formatted = digits;
    if (digits.length > 4) formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    else if (digits.length > 2) formatted = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    setText(formatted);
    if (formatted === "") onChange("");
    else {
      const iso = displayToIso(formatted);
      if (iso) onChange(iso);
    }
  };

  return (
    <div className="g-pop-anchor" ref={wrapRef}>
      <div className="g-input-wrap">
        <input
          id={id}
          className={`g-input g-input--trail ${open ? "is-focus" : ""} ${className}`}
          type="text"
          inputMode="numeric"
          placeholder={placeholder}
          maxLength={10}
          value={text}
          onChange={handleText}
          {...rest}
        />
        <button
          type="button"
          className="g-input-wrap__trail"
          onClick={() => setOpen((v) => !v)}
          aria-label="Open calendar"
          aria-expanded={open}
          disabled={rest.disabled}
        >
          <FiCalendar size={18} />
        </button>
      </div>
      {open ? (
        <DatePopover
          anchorRef={wrapRef}
          value={value}
          onChange={(iso) => onChange(iso)}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </div>
  );
}

export function TextInput({ value, onChange, type = "text", placeholder = "", className = "", lead = null, ...rest }) {
  const readOnly = useReadOnly();
  if (readOnly) {
    const text = type === "date" ? isoToDisplay(value) : value !== null && value !== undefined && value !== "" ? String(value) : "";
    return <Answer text={text} placeholder={placeholder} />;
  }
  if (type === "date") return <DateField value={value} onChange={onChange} className={className} {...rest} />;

  const input = (
    <input
      className={`g-input ${lead ? "g-input--lead" : ""} ${className}`}
      type={type}
      value={value ?? ""}
      placeholder={placeholder}
      onChange={(e) => onChange(type === "number" ? (e.target.value === "" ? null : Number(e.target.value)) : e.target.value)}
      {...rest}
    />
  );
  if (!lead) return input;
  return (
    <div className="g-input-wrap">
      <span className="g-input-wrap__lead" aria-hidden="true">
        {lead}
      </span>
      {input}
    </div>
  );
}

export function PasswordInput({ value, onChange, ...rest }) {
  const [show, setShow] = useState(false);
  return (
    <div className="g-input-wrap">
      <input
        className="g-input g-input--trail"
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...rest}
      />
      <button
        type="button"
        className="g-input-wrap__trail"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? "Hide password" : "Show password"}
      >
        {show ? <FiEyeOff size={18} /> : <FiEye size={18} />}
      </button>
    </div>
  );
}

export function TextArea({ value, onChange, placeholder = "", rows = 4, ...rest }) {
  const readOnly = useReadOnly();
  if (readOnly) return <Answer text={value} placeholder={placeholder} />;
  return (
    <textarea
      className="g-textarea"
      rows={rows}
      value={value ?? ""}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      style={{ minHeight: rows * 24 + 26 }}
      {...rest}
    />
  );
}

export function Select({ value, onChange, options, placeholder = "Select...", id }) {
  const readOnly = useReadOnly();
  if (readOnly) return <Answer text={options.find((o) => o.value === value)?.label || ""} />;
  return (
    <select id={id} className={`g-select ${value ? "" : "is-empty"}`} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
      <option value="" disabled>
        {placeholder}
      </option>
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

// ---------- choices ----------
function normalizeOption(opt) {
  if (opt && typeof opt === "object") return { value: opt.value, label: opt.label ?? opt.value };
  return { value: opt, label: opt };
}

// A single choice as tap chips. Nothing is chosen until the guardian taps one.
export function Chips({ value, onChange, options, label, allowClear = false }) {
  const readOnly = useReadOnly();
  const normalized = options.map(normalizeOption);
  return (
    <div className="g-chips" role="radiogroup" aria-label={label}>
      {normalized.map((opt) => {
        const on = value === opt.value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            role="radio"
            aria-checked={on}
            className={`g-chip ${on ? "is-on" : ""}`}
            disabled={readOnly}
            onClick={() => onChange(on && allowClear ? null : opt.value)}
          >
            {on ? <FiCheck size={16} strokeWidth={2.5} aria-hidden="true" /> : null}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

// "Select all that apply": a card of rows, each with a tick box.
export function Checklist({ value = [], onChange, options, label }) {
  const readOnly = useReadOnly();
  const normalized = options.map(normalizeOption);
  const toggle = (v) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <div className="g-checklist" role="group" aria-label={label}>
      {normalized.map((opt) => {
        const on = value.includes(opt.value);
        return (
          <button
            key={String(opt.value)}
            type="button"
            role="checkbox"
            aria-checked={on}
            className={`g-check-row ${on ? "is-on" : ""}`}
            disabled={readOnly}
            onClick={() => toggle(opt.value)}
          >
            <span className="g-checkbox" aria-hidden="true">
              {on ? <FiCheck size={14} strokeWidth={3} /> : null}
            </span>
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

// Kept for callers that still use the old name.
export const ChipMultiSelect = Checklist;

// Two chips, Yes and No. Starts with neither chosen.
export function YesNo({ value, onChange, yesLabel = "Yes", noLabel = "No", label }) {
  const readOnly = useReadOnly();
  return (
    <div className="g-yn" role="radiogroup" aria-label={label}>
      {[
        [true, yesLabel],
        [false, noLabel],
      ].map(([v, l]) => {
        const on = value === v;
        return (
          <button
            key={String(v)}
            type="button"
            role="radio"
            aria-checked={on}
            className={`g-chip ${on ? "is-on" : ""}`}
            disabled={readOnly}
            onClick={() => onChange(v)}
          >
            {l}
          </button>
        );
      })}
    </div>
  );
}

// Yes / No questions that follow each other share one card: each row has the
// question on the left and Yes / No on the right; a follow-up opens under it.
export function YesNoCard({ children }) {
  return <div className="g-yn-card">{children}</div>;
}

export function YesNoItem({ question, value, onChange, yesLabel, noLabel, children, id }) {
  const autoId = useId();
  const qid = id || autoId;
  return (
    <div className="g-yn-item">
      <div className="g-yn-row">
        <p id={qid}>{question}</p>
        <YesNo value={value} onChange={onChange} yesLabel={yesLabel} noLabel={noLabel} label={question} />
      </div>
      {children ? <div className="g-followup">{children}</div> : null}
    </div>
  );
}

// "Daily / Weekly / Monthly practice" or "Only before exam", with one time
// field that appears for the timed choices. Used three times in the form.
const PRACTICE_MODES = [
  { value: "daily", label: "Daily practice" },
  { value: "weekly", label: "Weekly practice" },
  { value: "monthly", label: "Monthly practice" },
  { value: "beforeExam", label: "Only before exam" },
];

export function DailyOrBeforeExam({ value = {}, onChange, label }) {
  const readOnly = useReadOnly();
  const mode = value.mode || null;
  const timed = mode === "daily" || mode === "weekly" || mode === "monthly";
  return (
    <div className="g-stack" style={{ "--gap": "10px" }}>
      <Chips
        label={label}
        value={mode}
        options={PRACTICE_MODES}
        onChange={(m) => onChange(m === "beforeExam" ? { mode: m, duration: "" } : { ...value, mode: m })}
      />
      {timed ? (
        readOnly ? (
          <Answer text={value.duration} />
        ) : (
          <input
            className="g-input"
            placeholder="e.g. 1 hour 30 minutes"
            value={value.duration ?? ""}
            onChange={(e) => onChange({ ...value, duration: e.target.value })}
            aria-label="How long"
          />
        )
      ) : null}
    </div>
  );
}
