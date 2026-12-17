import type { Report } from "@/lib/engine/report";
import { usd } from "@/lib/format";
import type { LeadIntent } from "./schema";

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/** Sends one email or throws. */
export type Mailer = (email: OutgoingEmail) => Promise<void>;

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const INTRO: Record<LeadIntent, string> = {
  save_report: "Here is the LLM cost report you saved on TokenTrim.",
  meterline_call:
    "Thanks for asking about Meterline. Someone from the team will reply to this address within one working day. Your report is below so you have the numbers to hand.",
  price_alert:
    "You asked to hear when model prices drop enough to change your numbers. We'll email this address when that happens. Your current report is below.",
};

/**
 * The email only contains figures we computed and a link we built. Nothing the
 * visitor typed (company, role) is echoed back, so the form can't be used to
 * send arbitrary text to someone else's inbox.
 */
export function renderReportEmail(report: Report, reportUrl: string, intent: LeadIntent): Omit<OutgoingEmail, "to"> {
  const subject = "Your LLM cost optimisation report is ready";
  const lines = [
    ["Spend today", `${usd(report.currentMonthly)} / month`],
    ["After optimising", `${usd(report.optimisedMonthly)} / month`],
    ["Potential saving", `${usd(report.monthlySavings)} / month (${usd(report.annualSavings)} / year)`],
  ];
  const url = escapeHtml(reportUrl);

  const text = [
    INTRO[intent],
    "",
    ...lines.map(([k, v]) => `${k}: ${v}`),
    "",
    `View your report: ${reportUrl}`,
    "",
    "You received this because this address was entered on TokenTrim. If that wasn't you, ignore this email; we won't send more.",
  ].join("\n");

  const html = `<!doctype html>
<html><body style="margin:0;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px">
<tr><td style="padding:28px 28px 8px">
<p style="margin:0;font-size:14px;font-weight:bold;color:#047857">TokenTrim</p>
<h1 style="margin:12px 0 0;font-size:22px">Your LLM cost optimisation report is ready</h1>
<p style="margin:12px 0 0;font-size:15px;line-height:1.5;color:#334155">${escapeHtml(INTRO[intent])}</p>
</td></tr>
<tr><td style="padding:16px 28px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;border-radius:8px">
${lines
  .map(
    ([k, v]) =>
      `<tr><td style="padding:10px 14px;font-size:14px;color:#475569">${escapeHtml(k)}</td><td align="right" style="padding:10px 14px;font-size:14px;font-weight:bold">${escapeHtml(v)}</td></tr>`,
  )
  .join("\n")}
</table>
</td></tr>
<tr><td style="padding:8px 28px 28px">
<a href="${url}" style="display:inline-block;background:#059669;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:12px 20px;border-radius:8px">View your report</a>
<p style="margin:16px 0 0;font-size:12px;color:#64748b;word-break:break-all">Or open: ${url}</p>
</td></tr>
</table>
<p style="max-width:560px;margin:16px auto 0;font-size:12px;line-height:1.5;color:#64748b">You received this because this address was entered on TokenTrim. If that wasn't you, ignore this email; we won't send more.</p>
</td></tr></table>
</body></html>`;

  return { subject, html, text };
}

/* ---------- Providers (plain HTTPS calls, no SDKs) ---------- */

const SEND_TIMEOUT_MS = 10_000;

function parseFrom(from: string): { name: string; email: string } {
  const match = from.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  return match ? { name: match[1] || "TokenTrim", email: match[2] } : { name: "TokenTrim", email: from.trim() };
}

async function check(res: Response, provider: string) {
  if (!res.ok) {
    const body = (await res.text()).slice(0, 300);
    throw new Error(`${provider} returned ${res.status}: ${body}`);
  }
}

export function createMailer(env: Record<string, string | undefined>): Mailer | null {
  const provider = (env.EMAIL_PROVIDER ?? "resend").trim().toLowerCase();
  const from = env.EMAIL_FROM?.trim();
  if (!from) return null;

  if (provider === "resend" && env.RESEND_API_KEY) {
    const key = env.RESEND_API_KEY;
    return async (email) => {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [email.to], subject: email.subject, html: email.html, text: email.text }),
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      });
      await check(res, "Resend");
    };
  }

  if (provider === "brevo" && env.BREVO_API_KEY) {
    const key = env.BREVO_API_KEY;
    const sender = parseFrom(from);
    return async (email) => {
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": key, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          sender,
          to: [{ email: email.to }],
          subject: email.subject,
          htmlContent: email.html,
          textContent: email.text,
        }),
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      });
      await check(res, "Brevo");
    };
  }

  return null;
}
