"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { FiDownload } from "react-icons/fi";
import { shubukan_api } from "@/config";
import { useToast } from "@/components/UIComponent/Toast/Toast";
import { useGuardianAuth } from "../Context/GuardianAuthContext";
import { Page } from "../UI/GefNav";
import { StatusBadge } from "../UI/Basics";
import { downloadFormPdfByRole } from "../UI/downloadPdf";
import { formatWindowDate } from "../Window/windowDates";

// Every form, one row each. Tap a row to open it; submitted forms have a
// download icon.
export default function MySubmissions() {
  const { authHeader } = useGuardianAuth();
  const { addToast } = useToast();
  const [forms, setForms] = useState(null);
  const [titles, setTitles] = useState({});
  const [downloading, setDownloading] = useState(null);

  useEffect(() => {
    shubukan_api
      .get("/guardian/evaluation-form", { headers: authHeader })
      .then((res) => setForms(res.data.data || []))
      .catch(() => {
        setForms([]);
        addToast("Could not load your submissions", "error");
      });
    // Names of the evaluations that are still open (closed ones are not in this list).
    shubukan_api
      .get("/guardian/evaluation-window/active", { headers: authHeader })
      .then((res) => setTitles(Object.fromEntries((res.data.data || []).map(({ window }) => [window._id, window.title]))))
      .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleDownload = async (form) => {
    setDownloading(form._id);
    try {
      await downloadFormPdfByRole("guardian", form._id, authHeader, `evaluation-${form.student?.name || form._id}.pdf`);
    } catch {
      addToast("Could not download PDF", "error");
    } finally {
      setDownloading(null);
    }
  };

  return (
    <Page tabs bar={{ title: "Submissions" }} width={720}>
      <h1 className="g-h1 g-desktop-only">Submissions</h1>
      {forms === null ? (
        <div className="g-skeleton" style={{ height: 160 }} />
      ) : forms.length === 0 ? (
        <div className="g-card g-card--flat g-empty">No forms yet. Fill one from Home when an evaluation is open.</div>
      ) : (
        <div className="g-list">
          {forms.map((f) => (
            <div key={f._id} className="g-list-row" style={{ cursor: "default" }}>
              <Link href={`/guardian-evaluation/form/${f.learnerId}/${f.windowId}`} className="g-grow g-stack g-row-link" style={{ "--gap": "4px" }}>
                <span className="g-bold">{f.student?.name || "Unnamed"}</span>
                {titles[f.windowId] ? <span className="g-small g-muted">{titles[f.windowId]}</span> : null}
                <span className="g-row g-row--wrap" style={{ "--gap": "8px" }}>
                  <StatusBadge status={f.status} home />
                  {f.status === "submitted" && f.submittedAt ? <span className="g-small g-muted">{formatWindowDate(f.submittedAt)}</span> : null}
                </span>
              </Link>
              {f.status === "submitted" ? (
                <button
                  type="button"
                  className="g-icon-btn g-icon-btn--verm"
                  onClick={() => handleDownload(f)}
                  disabled={downloading === f._id}
                  aria-label={`Download PDF for ${f.student?.name || "this form"}`}
                >
                  <FiDownload size={22} />
                </button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </Page>
  );
}
