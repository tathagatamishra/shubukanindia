"use client";
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Page } from "../UI/GefNav";
import { SubmissionsList } from "../Admin/AdminSubmissions";

// Submitted forms for students who train under this instructor.
export default function InstructorSubmissions() {
  const router = useRouter();
  const [headers, setHeaders] = useState(null);

  useEffect(() => {
    const t = localStorage.getItem("instructor_token");
    if (!t) {
      router.replace("/guardian-evaluation/instructor/login");
      return;
    }
    setHeaders({ Authorization: `Bearer ${t}` });
  }, [router]);

  return (
    <Page width={1120} bar={{ title: "Your students' forms", area: "instructor" }}>
      {headers ? <SubmissionsList role="instructor" headers={headers} endpoint="/instructor/evaluation-form" showInstructorFilter={false} /> : <div className="g-skeleton" style={{ height: 200 }} />}
    </Page>
  );
}
