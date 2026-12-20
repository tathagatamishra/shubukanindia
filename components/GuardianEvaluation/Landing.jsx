"use client";
import React from "react";
import Link from "next/link";
import { Page } from "./UI/GefNav";

const STEPS = ["Add your child", "Fill the form when your dojo opens it", "Submit, and download a PDF any time"];

export default function Landing() {
  return (
    <Page width={520}>
      <div className="g-auth g-welcome">
        <div className="g-stack" style={{ "--gap": "10px" }}>
          <h1 className="g-display">Your feedback shapes your child&apos;s karate training</h1>
          <p className="g-muted">
            One form, three parts: how your child is doing, feedback on their instructor, and the training you want for them.
          </p>
        </div>

        <div className="g-stack">
          <Link href="/guardian-evaluation/login" className="g-btn g-btn--primary g-btn--block">
            Log in
          </Link>
          <Link href="/guardian-evaluation/signup" className="g-btn g-btn--secondary g-btn--block">
            Create account
          </Link>
        </div>

        <section className="g-card g-card--flat g-steps" aria-labelledby="how-it-works">
          <h2 id="how-it-works" className="g-label g-muted">
            How it works
          </h2>
          <ol className="g-stack" style={{ "--gap": "14px", listStyle: "none", margin: 0, padding: 0 }}>
            {STEPS.map((t, i) => (
              <li key={t} className="g-step">
                <span className="g-step__num" aria-hidden="true">
                  {i + 1}
                </span>
                {t}
              </li>
            ))}
          </ol>
        </section>

        <p className="g-auth__end g-row g-small" style={{ justifyContent: "center", "--gap": "6px" }}>
          <span className="g-muted">Instructor or admin?</span>
          <Link href="/guardian-evaluation/staff" className="g-link">
            Staff sign in
          </Link>
        </p>
      </div>
    </Page>
  );
}
