import React from "react";

interface LogoMarkProps {
  size?: number;
  variant?: "filled" | "glyph";
}

export const LogoMark: React.FC<LogoMarkProps> = ({ size = 28, variant = "filled" }) => {
  if (variant === "glyph") {
    return (
      <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path
          d="M8.5 19.5V8.5L14 14L19.5 8.5V19.5"
          stroke="#0A1410"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="#10A37F" />
      <path
        d="M8.5 19.5V8.5L14 14L19.5 8.5V19.5"
        stroke="#0A1410"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
