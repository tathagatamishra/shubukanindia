"use client";
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { FiChevronDown, FiChevronLeft, FiChevronRight } from "react-icons/fi";

// Calendars work on "yyyy-mm-dd" strings so no time zone can shift a day.
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOW = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const pad2 = (n) => String(n).padStart(2, "0");
export const toIso = (y, m, d) => `${y}-${pad2(m + 1)}-${pad2(d)}`;
const parseIso = (iso) => {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? { y: Number(m[1]), m: Number(m[2]) - 1, d: Number(m[3]) } : null;
};
const daysIn = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
// Monday = 0
const firstDow = (y, m) => (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;
const addMonths = (y, m, n) => {
  const t = y * 12 + m + n;
  return { y: Math.floor(t / 12), m: ((t % 12) + 12) % 12 };
};
export const daysBetween = (a, b) => {
  const pa = parseIso(a);
  const pb = parseIso(b);
  if (!pa || !pb) return 0;
  return Math.round((Date.UTC(pb.y, pb.m, pb.d) - Date.UTC(pa.y, pa.m, pa.d)) / 86400000) + 1;
};
export const formatIso = (iso) => {
  const p = parseIso(iso);
  return p ? `${p.d} ${MONTHS[p.m].slice(0, 3)} ${p.y}` : "";
};

function useOutside(ref, onOutside, active = true) {
  useEffect(() => {
    if (!active) return undefined;
    const onDown = (e) => {
      if (!ref.current?.contains(e.target)) onOutside();
    };
    const onKey = (e) => e.key === "Escape" && onOutside();
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [ref, onOutside, active]);
}

// Keeps an absolutely placed pop-up on screen: centred on phones, under the
// field's left edge on desktop, never closer than 16 px to a screen edge.
function usePlaceUnder(popRef, anchorRef) {
  const [left, setLeft] = useState(0);
  useLayoutEffect(() => {
    const place = () => {
      const a = anchorRef.current?.getBoundingClientRect();
      const p = popRef.current;
      if (!a || !p) return;
      const vw = document.documentElement.clientWidth;
      const w = p.offsetWidth;
      const want = vw < 900 ? (vw - w) / 2 : a.left;
      const x = Math.min(vw - 16 - w, Math.max(16, want));
      setLeft(x - a.left);
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [popRef, anchorRef]);
  return left;
}

function MonthGrid({ y, m, cell, isDisabled }) {
  const total = daysIn(y, m);
  const lead = firstDow(y, m);
  const cells = [];
  // Days from the months on either side are shown greyed out.
  const prev = addMonths(y, m, -1);
  const prevDays = daysIn(prev.y, prev.m);
  for (let i = 0; i < lead; i++) cells.push({ out: true, d: prevDays - lead + i + 1, iso: toIso(prev.y, prev.m, prevDays - lead + i + 1) });
  for (let d = 1; d <= total; d++) cells.push({ d, iso: toIso(y, m, d) });
  const next = addMonths(y, m, 1);
  for (let d = 1; cells.length % 7; d++) cells.push({ out: true, d, iso: toIso(next.y, next.m, d) });
  return cells.map((c) => cell(c, isDisabled?.(c.iso)));
}

// ---------- Date of Birth (single date) ----------
export function DatePopover({ anchorRef, value, onChange, onClose, maxIso }) {
  const ref = useRef(null);
  useOutside(anchorRef, onClose);
  const left = usePlaceUnder(ref, anchorRef);
  const sel = parseIso(value);
  const today = new Date();
  const [view, setView] = useState(() => (sel ? { y: sel.y, m: sel.m } : { y: today.getFullYear() - 8, m: today.getMonth() }));
  const [mode, setMode] = useState("days"); // days | years | months
  const [yearPage, setYearPage] = useState(() => Math.floor(view.y / 12) * 12);

  const move = (n) => {
    if (mode === "years") setYearPage((p) => p + n * 12);
    else if (mode === "months") setView((v) => ({ ...v, y: v.y + n }));
    else setView((v) => addMonths(v.y, v.m, n));
  };

  return (
    <div ref={ref} className="g-popover g-cal" style={{ left, right: "auto" }} role="dialog" aria-label="Choose a date">
      <div className="g-cal__head">
        <button
          type="button"
          className="g-cal__title"
          onClick={() => {
            setYearPage(Math.floor(view.y / 12) * 12);
            setMode(mode === "days" ? "years" : "days");
          }}
          aria-label="Choose month and year"
        >
          {mode === "years" ? `${yearPage} – ${yearPage + 11}` : mode === "months" ? view.y : `${MONTHS[view.m]} ${view.y}`}
          <FiChevronDown size={16} color="var(--muted)" aria-hidden="true" />
        </button>
        <span className="g-grow" />
        <button type="button" className="g-icon-btn g-cal__arrow" onClick={() => move(-1)} aria-label="Previous">
          <FiChevronLeft size={18} />
        </button>
        <button type="button" className="g-icon-btn g-cal__arrow" onClick={() => move(1)} aria-label="Next">
          <FiChevronRight size={18} />
        </button>
      </div>

      {mode === "years" ? (
        <div className="g-cal__picks">
          {Array.from({ length: 12 }, (_, i) => yearPage + i).map((yr) => (
            <button
              key={yr}
              type="button"
              className={`g-cal__pick ${yr === view.y ? "is-on" : ""}`}
              onClick={() => {
                setView((v) => ({ ...v, y: yr }));
                setMode("months");
              }}
            >
              {yr}
            </button>
          ))}
        </div>
      ) : mode === "months" ? (
        <div className="g-cal__picks">
          {MONTHS.map((name, i) => (
            <button
              key={name}
              type="button"
              className={`g-cal__pick ${i === view.m ? "is-on" : ""}`}
              onClick={() => {
                setView((v) => ({ ...v, m: i }));
                setMode("days");
              }}
            >
              {name.slice(0, 3)}
            </button>
          ))}
        </div>
      ) : (
        <div className="g-cal__grid" role="grid">
          {DOW.map((d) => (
            <span key={d} className="g-cal__dow">
              {d}
            </span>
          ))}
          <MonthGrid
            y={view.y}
            m={view.m}
            isDisabled={(iso) => maxIso && iso > maxIso}
            cell={(c, disabled) => (
              <button
                key={c.iso}
                type="button"
                className={`g-cal__day ${c.out ? "is-out" : ""} ${c.iso === value ? "is-sel" : ""}`}
                disabled={disabled}
                aria-pressed={c.iso === value}
                aria-label={formatIso(c.iso)}
                onClick={() => {
                  onChange(c.iso);
                  if (c.out) setView(parseIso(c.iso));
                }}
              >
                {c.d}
              </button>
            )}
          />
        </div>
      )}

      <div className="g-cal__foot">
        <button
          type="button"
          className="g-link g-muted"
          style={{ color: "var(--muted)", fontSize: "var(--fs-label)" }}
          onClick={() => {
            onChange("");
            onClose();
          }}
        >
          Clear
        </button>
        <span className="g-grow" />
        <button type="button" className="g-btn g-btn--primary g-cal__done" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}

// ---------- Window dates (a start and an end) ----------
// First tap: start. Second tap: end. A third tap starts a new range.
// Months sit side by side and scroll sideways.
export function RangeCalendar({ start, end, onChange, minIso, onDone, monthsAhead = 12 }) {
  const scroller = useRef(null);
  const [page, setPage] = useState(0);
  const first = useMemo(() => {
    const p = parseIso(start) || parseIso(minIso) || { y: new Date().getFullYear(), m: new Date().getMonth() };
    const min = parseIso(minIso);
    // Start at the earlier of the chosen start and today, so editing an old window still shows it.
    if (min && (p.y * 12 + p.m) > (min.y * 12 + min.m)) return { y: min.y, m: min.m };
    return { y: p.y, m: p.m };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const months = useMemo(() => Array.from({ length: monthsAhead }, (_, i) => addMonths(first.y, first.m, i)), [first, monthsAhead]);
  const waitingForEnd = Boolean(start && !end);

  useEffect(() => {
    // Show the month of the chosen start date first.
    const p = parseIso(start);
    if (!p || !scroller.current) return;
    const idx = months.findIndex((mm) => mm.y === p.y && mm.m === p.m);
    const el = scroller.current.children[idx];
    if (idx > 0 && el) scroller.current.scrollLeft = el.offsetLeft - scroller.current.offsetLeft;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const onScroll = () => {
    const el = scroller.current;
    const step = el.children[0]?.offsetWidth + 24 || 1;
    setPage(Math.round(el.scrollLeft / step));
  };
  const scrollBy = (n) => {
    const el = scroller.current;
    const step = el.children[0]?.offsetWidth + 24 || 0;
    el.scrollBy({ left: n * step, behavior: "smooth" });
  };

  const pick = (iso) => {
    if (!start || end || iso < start) onChange(iso, "");
    else onChange(start, iso);
  };

  const days = start && end ? daysBetween(start, end) : 0;

  return (
    <div className="g-range-cal">
      <p className="g-small g-muted">Tap a start date, then an end date.</p>
      <div className="g-range-cal__summary">
        <div className={`g-range-cal__box ${!waitingForEnd ? "is-waiting" : ""}`}>
          <span className="g-tiny g-muted">Starts</span>
          <span className="g-bold">{formatIso(start) || "—"}</span>
        </div>
        <FiChevronRight size={18} color="var(--muted)" aria-hidden="true" />
        <div className={`g-range-cal__box ${waitingForEnd ? "is-waiting" : ""}`}>
          <span className="g-tiny g-muted">Ends</span>
          <span className="g-bold">{formatIso(end) || "—"}</span>
        </div>
      </div>
      <div className="g-range-cal__nav">
        <span className="g-tiny g-muted g-grow">Swipe for more months</span>
        <button type="button" className="g-icon-btn g-cal__arrow" onClick={() => scrollBy(-1)} aria-label="Previous month" disabled={page <= 0}>
          <FiChevronLeft size={18} />
        </button>
        <button type="button" className="g-icon-btn g-cal__arrow" onClick={() => scrollBy(1)} aria-label="Next month" disabled={page >= months.length - 1}>
          <FiChevronRight size={18} />
        </button>
      </div>
      <div className="g-range-cal__months" ref={scroller} onScroll={onScroll}>
        {months.map(({ y, m }) => (
          <div key={`${y}-${m}`} className="g-range-cal__month">
            <p className="g-bold">
              {MONTHS[m]} {y}
            </p>
            <div className="g-cal__grid">
              {DOW.map((d) => (
                <span key={d} className="g-cal__dow">
                  {d}
                </span>
              ))}
              <MonthGrid
                y={y}
                m={m}
                isDisabled={(iso) => minIso && iso < minIso}
                cell={(c, disabled) => {
                  if (c.out) return <span key={c.iso} className="g-cal__blank" />;
                  const isStart = c.iso === start;
                  const isEnd = c.iso === end;
                  const mid = start && end && c.iso > start && c.iso < end;
                  const cls = [
                    "g-cal__day",
                    isStart || isEnd ? "is-sel" : "",
                    mid ? "is-mid" : "",
                    isStart && end && end !== start ? "is-start" : "",
                    isEnd && start !== end ? "is-end" : "",
                  ].join(" ");
                  return (
                    <span key={c.iso} className={`g-cal__cell ${mid ? "is-mid" : ""} ${isStart && end && end !== start ? "is-start" : ""} ${isEnd && start !== end ? "is-end" : ""}`}>
                      <button type="button" className={cls} disabled={disabled} aria-pressed={isStart || isEnd} aria-label={formatIso(c.iso)} onClick={() => pick(c.iso)}>
                        {c.d}
                      </button>
                    </span>
                  );
                }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="g-range-cal__dots" aria-hidden="true">
        {months.map((mm, i) => (
          <span key={i} className={i === page ? "is-on" : ""} />
        ))}
      </div>
      <hr className="g-divider" />
      <div className="g-cal__foot">
        <span className="g-small g-muted" style={{ fontWeight: 500 }}>
          {days ? `${days} ${days === 1 ? "day" : "days"}` : ""}
        </span>
        <span className="g-grow" />
        <button type="button" className="g-link" style={{ color: "var(--muted)", fontSize: "var(--fs-label)" }} onClick={() => onChange("", "")}>
          Clear
        </button>
        <button type="button" className="g-btn g-btn--primary g-cal__done" onClick={onDone}>
          Done
        </button>
      </div>
    </div>
  );
}
