"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Page } from "../UI/GefNav";
import InstructorLogin from "../Instructor/InstructorLogin";
import { AdminLoginForm } from "../Admin/AdminLogin";

// One screen for both staff logins, with an Instructor / Admin switch.
// Instructors get an emailed code; admins use their ID and password.
export default function StaffSignIn({ initial = "instructor" }) {
  const router = useRouter();
  const [role, setRole] = useState(initial);

  const pick = (r) => {
    setRole(r);
    // Keep the address in step, so a bookmark opens the same tab.
    window.history.replaceState(null, "", r === "admin" ? "/guardian-evaluation/admin/login" : "/guardian-evaluation/instructor/login");
  };

  return (
    <Page bar={{ back: true, title: "Staff sign in", area: "staff", backHref: "/guardian-evaluation" }} width={460}>
      <div className="g-auth g-auth--card">
        <h1 className="g-h1">Staff sign in</h1>
        <div className="g-segmented" role="tablist" aria-label="I am">
          {[
            ["instructor", "Instructor"],
            ["admin", "Admin"],
          ].map(([r, label]) => (
            <button key={r} type="button" role="tab" aria-selected={role === r} className={role === r ? "is-on" : ""} onClick={() => pick(r)}>
              {label}
            </button>
          ))}
        </div>
        {role === "admin" ? <AdminLoginForm /> : <InstructorLogin onLoggedIn={() => router.push("/guardian-evaluation/instructor")} />}
      </div>
    </Page>
  );
}
