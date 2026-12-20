"use client";
import React, { useEffect, useMemo, useState } from "react";
import { FiSearch, FiDownload } from "react-icons/fi";
import { shubukan_api } from "@/config";
import { useToast } from "@/components/UIComponent/Toast/Toast";
import PdfViewerModal from "../UI/PdfViewerModal";
import { downloadFormPdfByRole, getFormPdfBlobUrl } from "../UI/downloadPdf";

const windowIdOf = (f) => String(f.windowId || f.window?._id || f.window || "");
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) : "");

// Every submitted form (drafts are never shown). Used by admins and, with
// role "instructor", by instructors for their own students.
export function SubmissionsList({ role, headers, endpoint, showInstructorFilter = true }) {
  const { addToast } = useToast();
  const [forms, setForms] = useState([]);
  const [windows, setWindows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [win, setWin] = useState("");
  const [ins, setIns] = useState("");
  const [viewing, setViewing] = useState(null); // { form, url }
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    if (!headers) return;
    Promise.all([
      shubukan_api.get(endpoint, { headers }),
      role === "admin" ? shubukan_api.get("/admin/evaluation-window", { headers }).catch(() => null) : Promise.resolve(null),
    ])
      .then(([res, winRes]) => {
        setForms(res.data.data || []);
        setWindows(winRes?.data?.data || []);
      })
      .catch(() => addToast("Could not load submissions", "error"))
      .finally(() => setLoading(false));
  }, [headers]); // eslint-disable-line react-hooks/exhaustive-deps

  const windowTitle = useMemo(() => new Map(windows.map((w) => [w._id, w.title])), [windows]);
  const windowOptions = useMemo(() => {
    const ids = [...new Set(forms.map(windowIdOf).filter(Boolean))];
    return ids.map((id) => ({ id, title: windowTitle.get(id) || forms.find((f) => windowIdOf(f) === id)?.window?.title || "Evaluation" }));
  }, [forms, windowTitle]);
  const instructorOptions = useMemo(() => [...new Set(forms.map((f) => f.student?.instructorName).filter(Boolean))].sort(), [forms]);

  const shown = forms.filter((f) => {
    if (q && !(f.student?.name || "").toLowerCase().includes(q.trim().toLowerCase())) return false;
    if (win && windowIdOf(f) !== win) return false;
    if (ins && f.student?.instructorName !== ins) return false;
    return true;
  });

  const nameOf = (f) => f.student?.name || "Evaluation";

  const download = async (f) => {
    setBusyId(f._id);
    try {
      await downloadFormPdfByRole(role, f._id, headers, `evaluation-${nameOf(f)}.pdf`);
    } catch {
      addToast("Could not download PDF", "error");
    } finally {
      setBusyId(null);
    }
  };

  const view = async (f) => {
    setViewing({ form: f, url: null });
    try {
      const url = await getFormPdfBlobUrl(role, f._id, headers);
      setViewing({ form: f, url });
    } catch (err) {
      addToast(err.response?.data?.message || "Could not load PDF", "error");
      setViewing(null);
    }
  };

  const closeView = () => {
    if (viewing?.url) window.URL.revokeObjectURL(viewing.url);
    setViewing(null);
  };

  const vf = viewing?.form;
  const vWin = vf ? windowTitle.get(windowIdOf(vf)) || vf.window?.title : "";

  return (
    <div className="g-stack" style={{ "--gap": "16px" }}>
      <h1 className="g-h1 g-desktop-only">Submitted forms</h1>
      <div className="g-filters">
        <div className="g-input-wrap g-grow">
          <FiSearch className="g-input-wrap__lead" size={20} aria-hidden="true" />
          <input className="g-input g-input--lead" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by learner name" aria-label="Search by learner name" />
        </div>
        <div className="g-row g-filters__chips">
          {windowOptions.length > 1 ? (
            <select className="g-chip-select" value={win} onChange={(e) => setWin(e.target.value)} aria-label="Window">
              <option value="">All windows</option>
              {windowOptions.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.title}
                </option>
              ))}
            </select>
          ) : null}
          {showInstructorFilter && instructorOptions.length > 1 ? (
            <select className="g-chip-select" value={ins} onChange={(e) => setIns(e.target.value)} aria-label="Instructor">
              <option value="">All instructors</option>
              {instructorOptions.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </div>

      {loading ? (
        <div className="g-skeleton" style={{ height: 200 }} />
      ) : shown.length === 0 ? (
        <div className="g-card g-empty">{forms.length ? "No forms match." : "No submitted forms yet."}</div>
      ) : (
        <div className="g-table g-table--subs" role="table" aria-label="Submitted forms">
          <div className="g-table__head" role="row">
            <span role="columnheader">Learner</span>
            <span role="columnheader">Dojo</span>
            <span role="columnheader">Instructor</span>
            <span role="columnheader">Submitted</span>
            <span role="columnheader" aria-label="Download" />
          </div>
          {shown.map((f) => (
            <div key={f._id} className="g-table__row g-sub-row" role="row">
              <button type="button" className="g-sub-row__open" onClick={() => view(f)} aria-label={`View ${nameOf(f)}'s form`} />
              <span role="cell" className="g-bold">
                {nameOf(f)}
              </span>
              <span role="cell" className="g-small g-muted g-sub-row__dojo">
                {f.student?.dojoName}
                <span className="g-phone-only"> · {f.student?.instructorName}</span>
              </span>
              <span role="cell" className="g-small g-muted g-desktop-only">
                {f.student?.instructorName}
              </span>
              <span role="cell" className="g-small g-muted">
                <span className="g-phone-only">Submitted </span>
                {fmtDate(f.submittedAt)}
              </span>
              <span role="cell" className="g-sub-row__dl">
                <button type="button" className="g-icon-btn g-icon-btn--verm" onClick={() => download(f)} disabled={busyId === f._id} aria-label={`Download ${nameOf(f)}'s PDF`}>
                  <FiDownload size={22} />
                </button>
              </span>
            </div>
          ))}
        </div>
      )}

      <PdfViewerModal
        open={!!viewing}
        onClose={closeView}
        pdfUrl={viewing?.url}
        title={vf ? nameOf(vf) : ""}
        subtitle={vf ? [vWin, vf.submittedAt ? `Submitted ${fmtDate(vf.submittedAt)}` : ""].filter(Boolean).join(" · ") : ""}
        onDownload={vf ? () => download(vf) : null}
        downloading={busyId === vf?._id}
      />
    </div>
  );
}

// Auth is checked one level up (app/guardian-evaluation/admin/layout.js).
export default function AdminSubmissions() {
  const [headers, setHeaders] = useState(null);
  useEffect(() => {
    const t = localStorage.getItem("adminToken");
    if (t) setHeaders({ Authorization: `Bearer ${t}` });
  }, []);
  return <SubmissionsList role="admin" headers={headers} endpoint="/admin/evaluation-form" />;
}
