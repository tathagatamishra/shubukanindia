"use client";
import React, { useEffect, useState } from "react";
import { FiPlus, FiUsers, FiEdit2, FiLock } from "react-icons/fi";
import { shubukan_api } from "@/config";
import { useToast } from "@/components/UIComponent/Toast/Toast";
import { WindowBadge } from "../UI/Basics";
import Menu from "../UI/Menu";
import ConfirmModal from "../UI/ConfirmModal";
import WindowSheet from "./WindowSheet";
import { formatWindowDate, getWindowStatus } from "../Window/windowDates";
import { loadDojoCards, matchDojo } from "./instructorDirectory";

// Auth is checked one level up (app/guardian-evaluation/admin/layout.js).
export default function AdminWindowManager() {
  const { addToast } = useToast();
  const [token, setToken] = useState(null);
  const [instructors, setInstructors] = useState([]);
  const [windows, setWindows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sheet, setSheet] = useState(null); // { window } — window is null for a new one
  const [closingWindow, setClosingWindow] = useState(null);

  useEffect(() => {
    const t = localStorage.getItem("adminToken");
    setToken(t);
    if (!t) {
      setLoading(false);
      return;
    }
    const headers = { Authorization: `Bearer ${t}` };
    Promise.all([
      shubukan_api.get("/admin/instructors", { headers }),
      shubukan_api.get("/admin/evaluation-window", { headers }),
      loadDojoCards().catch(() => []),
    ])
      .then(([instRes, winRes, cards]) => {
        setInstructors(
          (instRes.data.instructors || []).map((i) => {
            const d = matchDojo(i.name, cards);
            return { ...i, dojoName: d?.dojoName || "", photo: d?.photo || "" };
          }),
        );
        setWindows(winRes.data.data || []);
      })
      .catch(() => addToast("Could not load admin data", "error"))
      .finally(() => setLoading(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const refreshWindows = () => {
    shubukan_api
      .get("/admin/evaluation-window", { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => setWindows(res.data.data || []))
      .catch(() => {});
  };

  const handleCloseEarly = async (id) => {
    try {
      await shubukan_api.patch(`/admin/evaluation-window/${id}/close`, {}, { headers: { Authorization: `Bearer ${token}` } });
      addToast("Window closed", "success");
      refreshWindows();
    } catch (err) {
      addToast(err.response?.data?.message || "Could not close window", "error");
    } finally {
      setClosingWindow(null);
    }
  };

  const names = new Map(instructors.map((i) => [i.instructorId, i.name]));

  return (
    <div className="g-stack" style={{ "--gap": "16px" }}>
      <div className="g-row">
        <h1 className="g-h1 g-grow g-desktop-only">Evaluation windows</h1>
        <button type="button" className="g-btn g-btn--primary g-admin-new" onClick={() => setSheet({ window: null })} disabled={loading}>
          <FiPlus size={20} aria-hidden="true" />
          New window
        </button>
      </div>

      {loading ? (
        <div className="g-skeleton" style={{ height: 180 }} />
      ) : windows.length === 0 ? (
        <div className="g-card g-empty">No windows yet.</div>
      ) : (
        <div className="g-table" role="table" aria-label="Evaluation windows">
          <div className="g-table__head" role="row">
            <span role="columnheader">Window</span>
            <span role="columnheader">Dates</span>
            <span role="columnheader">Instructors</span>
            <span role="columnheader">Status</span>
            <span role="columnheader" aria-label="Actions" />
          </div>
          {windows.map((w) => {
            const status = getWindowStatus(w);
            const ins = (w.instructorCodes || []).map((c) => names.get(c) || c).join(", ");
            return (
              <div key={w._id} className="g-table__row g-window-row" role="row">
                <span role="cell" className="g-bold g-window-row__title">
                  {w.title}
                </span>
                <span role="cell" className="g-small g-muted g-window-row__dates">
                  {formatWindowDate(w.startDate)} – {formatWindowDate(w.endDate)}
                </span>
                <span role="cell" className="g-small g-muted g-window-row__ins">
                  <FiUsers size={16} className="g-phone-only" aria-hidden="true" />
                  {ins}
                </span>
                <span role="cell" className="g-window-row__status">
                  <WindowBadge status={status} />
                </span>
                <span role="cell" className="g-window-row__menu">
                  {status !== "closed" ? (
                    <Menu
                      label={`Actions for ${w.title}`}
                      items={[
                        { label: "Edit", icon: FiEdit2, onSelect: () => setSheet({ window: w }) },
                        { label: "Close early", icon: FiLock, danger: true, onSelect: () => setClosingWindow(w) },
                      ]}
                    />
                  ) : null}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <WindowSheet
        open={!!sheet}
        evaluationWindow={sheet?.window || null}
        instructors={instructors}
        token={token}
        onClose={() => setSheet(null)}
        onSaved={refreshWindows}
      />

      <ConfirmModal
        open={!!closingWindow}
        onClose={() => setClosingWindow(null)}
        onConfirm={() => handleCloseEarly(closingWindow._id)}
        title="Close this window early?"
        message={`Close "${closingWindow?.title || "this window"}" now? Guardians won't be able to submit or edit forms for it anymore.`}
        confirmLabel="Close early"
        icon={<FiLock size={18} aria-hidden="true" />}
        variant="danger"
      />
    </div>
  );
}
