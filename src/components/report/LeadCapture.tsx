"use client";

import { useState, type RefObject } from "react";
import type { WorkloadLine } from "@/lib/domain/types";
import type { Report } from "@/lib/engine/report";
import { SPEND_BANDS, SPEND_BAND_LABELS, spendBandFor, type LeadIntent, type SpendBand } from "@/lib/leads/schema";

const TABS: { intent: LeadIntent; label: string; short: string; title: string; body: string; button: string }[] = [
  {
    intent: "save_report",
    label: "Email me this report",
    short: "Email it",
    title: "Keep this report",
    body: "We'll email you a link to these results, so you can share them with your team.",
    button: "Email me the report",
  },
  {
    intent: "meterline_call",
    label: "Talk to Meterline",
    short: "Talk to us",
    title: "Talk to Meterline",
    body: "Someone from Meterline will reply by email within one working day, with your report to hand.",
    button: "Request a call",
  },
  {
    intent: "price_alert",
    label: "Price-drop alerts",
    short: "Alerts",
    title: "Hear when prices drop",
    body: "We'll email you when a price change would meaningfully lower this bill. No other emails.",
    button: "Turn on alerts",
  },
];

type Status =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "done"; reportUrl: string; emailSent: boolean; email: string }
  | { kind: "error"; message: string; fieldErrors: Record<string, string> };

const input =
  "mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm transition " +
  "placeholder:text-slate-400 hover:border-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/15 aria-[invalid=true]:border-rose-500";

interface Props {
  report: Report;
  lines: WorkloadLine[];
  intent: LeadIntent;
  onIntentChange: (intent: LeadIntent) => void;
  emailRef: RefObject<HTMLInputElement | null>;
}

export function LeadCapture({ report, lines, intent, onIntentChange, emailRef }: Props) {
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState<SpendBand | "">(spendBandFor(report.currentMonthly));
  const [website, setWebsite] = useState(""); // honeypot
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [copied, setCopied] = useState(false);
  const tab = TABS.find((t) => t.intent === intent) ?? TABS[0];
  const fieldErrors = status.kind === "error" ? status.fieldErrors : {};

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setStatus({ kind: "sending" });
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          companyName: companyName || null,
          role: role || null,
          spendBand: spendBand || null,
          intent,
          workload: lines,
          website,
        }),
        signal: AbortSignal.timeout(20_000),
      });
      const body = await res.json();
      if (body.ok) {
        setStatus({ kind: "done", reportUrl: body.reportUrl, emailSent: body.emailSent, email });
      } else {
        setStatus({ kind: "error", message: body.message, fieldErrors: body.fieldErrors ?? {} });
        if (body.fieldErrors?.email) emailRef.current?.focus();
      }
    } catch {
      setStatus({
        kind: "error",
        message: "We couldn't reach the server. Your results are still here; please try again.",
        fieldErrors: {},
      });
    }
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the link is still visible to copy by hand */
    }
  }

  return (
    <section
      id="save-report"
      aria-labelledby="lead-heading"
      className="scroll-mt-24 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <div role="tablist" aria-label="What would you like?" className="grid grid-cols-3 border-b border-slate-200 bg-slate-50 sm:flex">
        {TABS.map((t) => {
          const selected = t.intent === intent;
          return (
            <button
              key={t.intent}
              type="button"
              role="tab"
              id={`lead-tab-${t.intent}`}
              aria-selected={selected}
              aria-controls="lead-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => onIntentChange(t.intent)}
              onKeyDown={(e) => {
                if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                const i = TABS.findIndex((x) => x.intent === intent);
                const next = TABS[(i + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length];
                onIntentChange(next.intent);
                document.getElementById(`lead-tab-${next.intent}`)?.focus();
              }}
              className={`relative whitespace-nowrap px-2 py-3 text-sm font-medium transition-colors sm:px-6 ${
                selected ? "bg-white text-slate-900" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span className="sm:hidden">{t.short}</span>
              <span className="hidden sm:inline">{t.label}</span>
              {selected && <span className="absolute inset-x-0 top-0 h-0.5 bg-emerald-500" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      <div id="lead-panel" role="tabpanel" aria-labelledby={`lead-tab-${intent}`} className="p-5 sm:p-7">
        {status.kind === "done" ? (
          <div role="status" className="animate-rise">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-lg text-emerald-700" aria-hidden="true">
                ✓
              </span>
              <h3 id="lead-heading" className="text-lg font-semibold text-slate-900">
                {status.emailSent ? `Sent to ${status.email}` : "Your report is saved"}
              </h3>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              {status.emailSent
                ? "Check your inbox (and the spam folder, just in case). Your report link:"
                : "We couldn't send the email just now, but your report is saved. Here's the link:"}
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input readOnly value={status.reportUrl} aria-label="Report link" className={`${input} mt-0 font-mono text-xs`} onFocus={(e) => e.target.select()} />
              <button
                type="button"
                onClick={() => copy(status.reportUrl)}
                className="shrink-0 rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                {copied ? "Copied" : "Copy link"}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <h3 id="lead-heading" className="text-lg font-semibold text-slate-900">
              {tab.title}
            </h3>
            <p className="mt-1 text-sm text-slate-600">{tab.body}</p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="lead-email" className="text-xs font-medium text-slate-700">
                  Work email <span className="text-rose-700" aria-hidden="true">*</span>
                </label>
                <input
                  ref={emailRef}
                  id="lead-email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  aria-invalid={!!fieldErrors.email}
                  aria-describedby={fieldErrors.email ? "lead-email-error" : undefined}
                  className={input}
                />
                {fieldErrors.email && (
                  <p id="lead-email-error" className="mt-1 text-xs text-rose-700">
                    {fieldErrors.email}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="lead-company" className="text-xs font-medium text-slate-700">
                  Company <span className="font-normal text-slate-500">(optional)</span>
                </label>
                <input id="lead-company" autoComplete="organization" maxLength={120} value={companyName} onChange={(e) => setCompanyName(e.target.value)} className={input} />
              </div>
              <div>
                <label htmlFor="lead-role" className="text-xs font-medium text-slate-700">
                  Role <span className="font-normal text-slate-500">(optional)</span>
                </label>
                <input id="lead-role" autoComplete="organization-title" maxLength={80} value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. CTO" className={input} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="lead-band" className="text-xs font-medium text-slate-700">
                  Monthly LLM spend <span className="font-normal text-slate-500">(optional)</span>
                </label>
                <select id="lead-band" value={spendBand} onChange={(e) => setSpendBand(e.target.value as SpendBand | "")} className={input}>
                  <option value="">Prefer not to say</option>
                  {SPEND_BANDS.map((b) => (
                    <option key={b} value={b}>
                      {SPEND_BAND_LABELS[b]}
                    </option>
                  ))}
                </select>
              </div>
              {/* Honeypot: invisible to people and skipped by keyboard and screen readers. */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                <label htmlFor="lead-website">Website</label>
                <input id="lead-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="max-w-md text-xs leading-relaxed text-slate-500">
                We store your email with this report and send you one email. The shareable report link
                never shows your email or company.
              </p>
              <button
                type="submit"
                disabled={status.kind === "sending"}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.98] disabled:cursor-wait disabled:opacity-70"
              >
                {status.kind === "sending" ? "Saving…" : tab.button}
              </button>
            </div>
            <div aria-live="polite">
              {status.kind === "error" && (
                <p role="alert" className="animate-rise mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-100">
                  {status.message}
                </p>
              )}
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
