import React from "react";

export function HubMark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 select-none">
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2" y="2" width="24" height="24" rx="5" fill="#c81824" />
        <path d="M8 7H11.5V21H8V7Z" fill="#ffffff" />
        <path d="M16.5 7H20V21H16.5V7Z" fill="#ffffff" />
        <path d="M11.5 12.2H16.5V15.8H11.5V12.2Z" fill="#ffffff" />
      </svg>
      {!compact && (
        <span className="text-[1.25rem] font-extrabold tracking-tight text-[#f4f4f7]">
          HUB
        </span>
      )}
    </span>
  );
}
