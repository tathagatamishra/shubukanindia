"use client";
import React from "react";
import Link from "next/link";
import { FiAlertCircle } from "react-icons/fi";

// Shown when the email typed on a log-in screen has no guardian account.
export default function NoAccountNotice() {
  return (
    <div className="g-notice" role="alert">
      <p className="g-notice__title">
        <FiAlertCircle size={18} aria-hidden="true" />
        No account uses this email
      </p>
      <p>Check the spelling, or create an account.</p>
      <Link href="/guardian-evaluation/signup" className="g-btn g-btn--primary g-btn--block">
        Create an account
      </Link>
    </div>
  );
}
