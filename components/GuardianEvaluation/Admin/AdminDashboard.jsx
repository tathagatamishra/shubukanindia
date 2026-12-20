"use client";
import React, { useEffect, useState } from "react";
import { FiCalendar, FiFileText } from "react-icons/fi";
import { Page } from "../UI/GefNav";
import AdminWindowManager from "./AdminWindowManager";
import AdminSubmissions from "./AdminSubmissions";

const TABS = [
  { key: "windows", label: "Windows", icon: FiCalendar },
  { key: "submissions", label: "Submissions", icon: FiFileText },
];

// Auth is checked one level up (app/guardian-evaluation/admin/layout.js).
export default function AdminDashboard() {
  const [tab, setTab] = useState("windows");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tab") === "submissions") setTab("submissions");
  }, []);

  const pick = (key) => {
    setTab(key);
    window.history.replaceState(null, "", key === "submissions" ? "?tab=submissions" : window.location.pathname);
  };

  return (
    <Page
      width={1120}
      bar={{
        title: "Admin",
        area: "admin",
        tabList: TABS.map((t) => ({ ...t, active: tab === t.key, onSelect: () => pick(t.key) })),
      }}
    >
      <div className="g-segmented g-phone-only-flex" role="tablist" aria-label="Admin">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={tab === t.key ? "is-on" : ""} onClick={() => pick(t.key)}>
            <t.icon size={16} aria-hidden="true" />
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel">{tab === "windows" ? <AdminWindowManager /> : <AdminSubmissions />}</div>
    </Page>
  );
}
