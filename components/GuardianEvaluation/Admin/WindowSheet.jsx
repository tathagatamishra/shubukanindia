"use client";
import React, { useEffect, useRef, useState } from "react";
import { FiCalendar, FiCheck, FiMail } from "react-icons/fi";
import { shubukan_api } from "@/config";
import { useToast } from "@/components/UIComponent/Toast/Toast";
import Sheet from "../UI/Sheet";
import { Field, TextInput } from "../UI/FormFields";
import { RangeCalendar, formatIso } from "../UI/Calendar";
import { toWindowDateInput } from "../Window/windowDates";
import { initials } from "../UI/GefNav";

// Today in India, as yyyy-mm-dd (windows are set in IST).
const todayIst = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

// New window (no evaluationWindow) or Edit window.
export default function WindowSheet({ open, onClose, evaluationWindow, instructors, token, onSaved }) {
  const { addToast } = useToast();
  const editing = Boolean(evaluationWindow);
  const [title, setTitle] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [codes, setCodes] = useState([]);
  const [saving, setSaving] = useState(false);
  const [calOpen, setCalOpen] = useState(false);
  const datesRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setCalOpen(false);
    if (evaluationWindow) {
      setTitle(evaluationWindow.title || "");
      setStartDate(toWindowDateInput(evaluationWindow.startDate));
      setEndDate(toWindowDateInput(evaluationWindow.endDate));
      setCodes(evaluationWindow.instructorCodes || []);
    } else {
      setTitle("");
      setStartDate("");
      setEndDate("");
      setCodes([]);
    }
  }, [open, evaluationWindow]);

  const toggle = (c) => setCodes((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]));

  const submit = async (e) => {
    e.preventDefault();
    if (!title || !startDate || !endDate || codes.length === 0) {
      addToast("Please fill title, dates and select at least one instructor", "warning");
      return;
    }
    setSaving(true);
    const headers = { Authorization: `Bearer ${token}` };
    const body = { title, startDate, endDate, instructorCodes: codes };
    try {
      if (editing) {
        await shubukan_api.put(`/admin/evaluation-window/${evaluationWindow._id}`, body, { headers });
        addToast("Window updated", "success");
      } else {
        await shubukan_api.post("/admin/evaluation-window", body, { headers });
        addToast("Evaluation window opened and guardians notified", "success");
      }
      onSaved?.();
      onClose();
    } catch (err) {
      addToast(err.response?.data?.message || (editing ? "Could not update window" : "Could not create window"), "error");
    } finally {
      setSaving(false);
    }
  };

  const today = todayIst();
  // An old window keeps its past start date selectable while editing.
  const minIso = editing && startDate && startDate < today ? startDate : today;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={calOpen ? "Window dates" : editing ? "Edit window" : "New evaluation window"}
      width={720}
      footer={
        calOpen ? null : (
          <button type="submit" form="window-form" className="g-btn g-btn--primary g-btn--block" disabled={saving}>
            {saving ? "Saving..." : editing ? "Save changes" : "Open & notify guardians"}
          </button>
        )
      }
    >
      {calOpen ? (
        <RangeCalendar
          start={startDate}
          end={endDate}
          minIso={minIso}
          onChange={(s, e) => {
            setStartDate(s);
            setEndDate(e);
          }}
          onDone={() => setCalOpen(false)}
        />
      ) : (
        <form id="window-form" onSubmit={submit} className="g-stack" style={{ "--gap": "20px" }}>
          <Field label="Title" htmlFor="w-title">
            <TextInput id="w-title" value={title} onChange={setTitle} placeholder="e.g. Q1 2027 Guardian Evaluation" />
          </Field>
          <div className="g-split" ref={datesRef}>
            {[
              ["Starts", startDate],
              ["Ends", endDate],
            ].map(([label, v]) => (
              <Field key={label} label={label}>
                <button type="button" className={`g-input g-date-btn ${v ? "" : "is-empty"}`} onClick={() => setCalOpen(true)} aria-label={`${label}: ${v ? formatIso(v) : "not set"}. Choose window dates`}>
                  <span className="g-grow">{v ? formatIso(v) : "dd/mm/yyyy"}</span>
                  <FiCalendar size={20} aria-hidden="true" />
                </button>
              </Field>
            ))}
          </div>
          <div className="g-stack" style={{ "--gap": "8px" }}>
            <div className="g-row">
              <span className="g-field__label g-grow" id="w-ins-label">
                Instructors
              </span>
              {codes.length ? (
                <span className="g-small" style={{ color: "var(--verm)", fontWeight: 500 }}>
                  {codes.length} selected
                </span>
              ) : null}
            </div>
            <div className="g-pick-list g-pick-list--scroll g-pick-list--instructors" role="group" aria-labelledby="w-ins-label">
              {instructors.map((i) => {
                const on = codes.includes(i.instructorId);
                return (
                  <button key={i.instructorId} type="button" role="checkbox" aria-checked={on} className={`g-pick ${on ? "is-on" : ""}`} onClick={() => toggle(i.instructorId)}>
                    {i.photo ? (
                      <img className="g-avatar g-avatar--photo" src={i.photo} alt="" width={44} height={44} loading="lazy" />
                    ) : (
                      <span className="g-avatar" aria-hidden="true">
                        {initials(i.name)}
                      </span>
                    )}
                    <span className="g-grow g-stack" style={{ "--gap": "0px" }}>
                      <span className="g-bold">{i.name}</span>
                      {i.dojoName ? <span className="g-small g-muted">{i.dojoName}</span> : null}
                    </span>
                    <span className={`g-checkbox ${on ? "is-on" : ""}`} aria-hidden="true">
                      {on ? <FiCheck size={14} strokeWidth={3} /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          {!editing ? (
            <p className="g-row g-small g-muted" style={{ alignItems: "flex-start", "--gap": "8px" }}>
              <FiMail size={16} style={{ flex: "none", marginTop: 1 }} aria-hidden="true" />
              Guardians of these instructors&apos; students get an email when the window opens.
            </p>
          ) : null}
        </form>
      )}
    </Sheet>
  );
}
