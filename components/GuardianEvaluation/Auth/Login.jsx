"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FiArrowRight, FiMail } from "react-icons/fi";
import { shubukan_api } from "@/config";
import { useToast } from "@/components/UIComponent/Toast/Toast";
import { useGuardianAuth } from "../Context/GuardianAuthContext";
import { Page } from "../UI/GefNav";
import { Field, TextInput, PasswordInput } from "../UI/FormFields";
import EmailCodeForm from "./EmailCodeForm";
import NoAccountNotice from "./NoAccountNotice";

export default function Login() {
  const router = useRouter();
  const { addToast } = useToast();
  const { login, logout } = useGuardianAuth();
  const [mode, setMode] = useState("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [missingAccount, setMissingAccount] = useState(false);

  const changeEmail = (value) => {
    setEmail(value);
    setMissingAccount(false);
  };

  const finishLogin = (token) => {
    login(token);
    addToast("Welcome back", "success");
    router.push("/guardian-evaluation");
  };

  const changeMode = (nextMode) => {
    setPassword("");
    setMissingAccount(false);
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
      } else if (err.response?.status === 404) {
        setMissingAccount(true);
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
                onChange={changeEmail}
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
            {missingAccount ? <NoAccountNotice /> : null}
            <button type="submit" className={`g-btn ${missingAccount ? "g-btn--secondary" : "g-btn--primary"} g-btn--block`} disabled={loading}>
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
        {mode !== "reset" ? (
          <Link href="/guardian-evaluation/signup" className="g-auth-new">
            <span className="g-auth-new__text">
              <span className="g-muted">New here?</span>
              <strong>Create an account</strong>
            </span>
            <span className="g-auth-new__go" aria-hidden="true">
              <FiArrowRight size={20} />
            </span>
          </Link>
        ) : null}
      </div>
    </Page>
  );
}
