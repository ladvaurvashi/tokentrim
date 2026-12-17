/** Wordmark: three bars of falling height, the last one trimmed. */
export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" className="shrink-0">
        <rect width="28" height="28" rx="7" fill={dark ? "#ffffff" : "#0b1220"} />
        <rect x="6" y="7" width="16" height="3.5" rx="1.75" fill={dark ? "#0b1220" : "#ffffff"} />
        <rect x="6" y="12.25" width="11" height="3.5" rx="1.75" fill={dark ? "#0b1220" : "#ffffff"} />
        <rect x="6" y="17.5" width="6" height="3.5" rx="1.75" fill="#10b981" />
      </svg>
      <span className={`text-[17px] font-semibold tracking-tight ${dark ? "text-white" : "text-slate-900"}`}>
        TokenTrim
      </span>
    </span>
  );
}
