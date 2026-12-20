"use client";
import { useTextScale } from "../Context/FormFontSizeContext";

export default function GefRoot({ children, className = "" }) {
  const { scale } = useTextScale();

  return (
    <div className={`gef-app ${className}`} style={{ "--gef-scale": scale }}>
      {children}
    </div>
  );
}
