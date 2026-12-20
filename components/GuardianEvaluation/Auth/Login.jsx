"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FiMail } from "react-icons/fi";
import { shubukan_api } from "@/config";
import { useToast } from "@/components/UIComponent/Toast/Toast";
import { useGuardianAuth } from "../Context/GuardianAuthContext";
import { Page } from "../UI/GefNav";
import { Field, TextInput, PasswordInput } from "../UI/FormFields";
import EmailCodeForm from "./EmailCodeForm";

export default function Login() {
  const router = useRouter();
  const { addToast } = useToast();
  const { login, logout } = useGuardianAuth();
  const [mode, setMode] = useState("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const finishLogin = (token) => {
    login(token);
    addToast("Welcome back", "success");
    router.push("/guardian-evaluation");
  };

  const changeMode = (nextMode) => {
    setPassword("");
    setMode(nextMode);
  };

  const finishEmailCode = (data) => {
    if (mode === "reset") {
      logout();
      changeMode("password");
      addToast(data.message, "success");
      return;
    }
    finishLogin(data.token);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    try {
      const res = await shubukan_api.post("/guardian/login", { email, password });
      finishLogin(res.data.token);
    } catch (err) {
      if (err.response?.status === 403) {
        addToast(err.response.data.message || "Please verify your email first", "warning");
        localStorage.setItem("guardian_verify_email", email);
        router.push("/guardian-evaluation/verify");
      } else {
        addToast(err.response?.data?.message || "Login failed", "error");
      }
    } finally {
      setLoading(false);
    }
  };

  const title = mode === "reset" ? "Reset your password" : mode === "login" ? "Log in with an email code" : "Welcome back";

  return (
    <Page bar={{ back: true, title: "Log in" }} width={460}>
      <div className="g-auth g-auth--card">
        <h1 className="g-h1">{title}</h1>
        {mode === "password" ? (
          <form onSubmit={handleSubmit} className="g-stack" style={{ "--gap": "20px" }} aria-busy={loading}>
            <Field label="Email" htmlFor="guardian-login-email">
              <TextInput
                id="guardian-login-email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={setEmail}
                placeholder="you@example.com"
                lead={<FiMail size={18} />}
                disabled={loading}
                required
              />
            </Field>
            <div className="g-stack" style={{ "--gap": "8px" }}>
              <Field label="Password" htmlFor="guardian-login-password">
                <PasswordInput
                  id="guardian-login-password"
                  value={password}
                  onChange={setPassword}
                  placeholder="Your password"
                  autoComplete="current-password"
                  disabled={loading}
                  required
                />
              </Field>
              <button type="button" className="g-link" style={{ alignSelf: "flex-end" }} disabled={loading} onClick={() => changeMode("reset")}>
                Forgot password?
              </button>
            </div>
            <button type="submit" className="g-btn g-btn--primary g-btn--block" disabled={loading}>
              {loading ? "Logging in..." : "Log in"}
            </button>
            <div className="g-or">or</div>
            <button type="button" className="g-btn g-btn--secondary g-btn--block" disabled={loading} onClick={() => changeMode("login")}>
              <FiMail size={18} aria-hidden="true" />
              Log in with an email code (OTP)
            </button>
          </form>
        ) : (
          <EmailCodeForm
            key={mode}
            purpose={mode}
            email={email}
            setEmail={setEmail}
            onComplete={finishEmailCode}
            onBack={() => changeMode("password")}
          />
        )}
        <p className="g-auth__end g-row g-small" style={{ justifyContent: "center", "--gap": "6px" }}>
          <span className="g-muted">New here?</span>
          <Link href="/guardian-evaluation/signup" className="g-link">
            Create an account
          </Link>
        </p>
      </div>
    </Page>
  );
}
