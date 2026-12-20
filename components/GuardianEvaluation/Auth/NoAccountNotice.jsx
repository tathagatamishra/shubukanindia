"use client";
import React from "react";
import Link from "next/link";

// Shown when the email typed on a log-in screen has no guardian account.
export default function NoAccountNotice() {
  return (
    <div className="g-notice" role="alert">
      <p>
        <strong>No account uses this email.</strong> Check the spelling, or create an account.
      </p>
      <Link href="/guardian-evaluation/signup" className="g-btn g-btn--primary g-btn--block">
        Create an account
      </Link>
    </div>
  );
}
