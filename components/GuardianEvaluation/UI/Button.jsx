"use client";
import React from "react";

const VARIANTS = {
  primary: "g-btn--primary",
  secondary: "g-btn--secondary",
  outline: "g-btn--secondary",
  danger: "g-btn--danger",
  quiet: "g-btn--quiet",
  ghost: "g-btn--ghost",
  gold: "g-btn--secondary",
};

export default function Button({ children, variant = "primary", size = "md", block = false, disabled = false, type = "button", onClick, className = "", icon = null, ...rest }) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`g-btn ${VARIANTS[variant] || ""} ${size === "sm" ? "g-btn--sm" : ""} ${block ? "g-btn--block" : ""} ${className}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}
