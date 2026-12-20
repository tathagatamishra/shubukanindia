"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { shubukan_api } from "@/config";
import { useToast } from "@/components/UIComponent/Toast/Toast";
import { Page } from "../UI/GefNav";
import { Field, TextInput, PasswordInput } from "../UI/FormFields";

export default function Signup() {
  const router = useRouter();
  const { addToast } = useToast();
  const [form, setForm] = useState({ name: "", email: "", password: "", mobile: "" });
  const [loading, setLoading] = useState(false);

  const set = (key) => (v) => setForm((f) => ({ ...f, [key]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await shubukan_api.post("/guardian/signup", form);
      addToast(res.data.message || "OTP sent to your email", "success");
      localStorage.setItem("guardian_verify_email", form.email);
      router.push("/guardian-evaluation/verify");
    } catch (err) {
      addToast(err.response?.data?.message || "Signup failed", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Page bar={{ back: true, title: "Create account" }} width={460}>
      <div className="g-auth g-auth--card">
        <h1 className="g-h1">Create your account</h1>
        <form onSubmit={handleSubmit} className="g-stack" style={{ "--gap": "20px" }} aria-busy={loading}>
          <Field label="Full name" htmlFor="signup-name">
            <TextInput id="signup-name" value={form.name} onChange={set("name")} placeholder="Your name" autoComplete="name" required />
          </Field>
          <Field label="Email" htmlFor="signup-email">
            <TextInput id="signup-email" type="email" value={form.email} onChange={set("email")} placeholder="you@example.com" autoComplete="email" required />
          </Field>
          <Field label="Mobile" htmlFor="signup-mobile" optional>
            <TextInput id="signup-mobile" type="tel" value={form.mobile} onChange={set("mobile")} placeholder="Mobile number" autoComplete="tel" />
          </Field>
          <Field label="Password" htmlFor="signup-password" hint="At least 8 characters">
            <PasswordInput
              id="signup-password"
              value={form.password}
              onChange={set("password")}
              placeholder="Create a password"
              autoComplete="new-password"
              minLength={8}
              required
            />
          </Field>
          <button type="submit" className="g-btn g-btn--primary g-btn--block" disabled={loading}>
            {loading ? "Creating account..." : "Create account"}
          </button>
        </form>
        <p className="g-auth__end g-row g-small" style={{ justifyContent: "center", "--gap": "6px" }}>
          <span className="g-muted">Already have an account?</span>
          <Link href="/guardian-evaluation/login" className="g-link">
            Log in
          </Link>
        </p>
      </div>
    </Page>
  );
}
