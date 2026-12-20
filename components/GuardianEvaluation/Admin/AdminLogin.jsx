"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { shubukan_api } from "@/config";
import { useToast } from "@/components/UIComponent/Toast/Toast";
import { Field, TextInput, PasswordInput } from "@/components/GuardianEvaluation/UI/FormFields";
import StaffSignIn from "@/components/GuardianEvaluation/Staff/StaffSignIn";

// The Admin half of Staff sign in: admin ID and password.
export function AdminLoginForm() {
  const router = useRouter();
  const { addToast } = useToast();
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!id || !password) {
      addToast("Please enter your admin ID and password", "warning");
      return;
    }
    setLoading(true);
    try {
      const { data } = await shubukan_api.post("/admin/login", { id, password });
      localStorage.setItem("adminToken", data.token);
      addToast("Welcome back", "success");
      router.push("/guardian-evaluation/admin");
    } catch (err) {
      addToast(err.response?.data?.error || err.response?.data?.message || "Login failed", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleLogin} className="g-stack" style={{ "--gap": "20px" }} aria-busy={loading}>
      <Field label="Admin ID" htmlFor="admin-id">
        <TextInput id="admin-id" value={id} onChange={setId} placeholder="Admin ID" autoComplete="username" required />
      </Field>
      <Field label="Password" htmlFor="admin-password">
        <PasswordInput id="admin-password" value={password} onChange={setPassword} placeholder="Your password" autoComplete="current-password" required />
      </Field>
      <button type="submit" className="g-btn g-btn--primary g-btn--block" disabled={loading}>
        {loading ? "Signing in..." : "Log in"}
      </button>
      <p className="g-small g-muted g-center">Instructors get a one-time code by email instead.</p>
    </form>
  );
}

export default function AdminLogin() {
  return <StaffSignIn initial="admin" />;
}
