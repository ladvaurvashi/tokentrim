"use client";

import { useState } from "react";
import { INTAKE_LIMITS } from "@/lib/guard/limits";
import { FAILURE_MESSAGES, type IntakeResponse } from "@/lib/intake/types";
import type { DraftLine } from "@/lib/workload/draft";

const EXAMPLE =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

type Status =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "done"; count: number; warnings: string[] }
  | { kind: "failed"; message: string };

interface Props {
  text: string;
  onTextChange: (text: string) => void;
  onExtracted: (lines: DraftLine[]) => void;
}

/** Client-side guard: the server enforces the same limit. */
const CLIENT_TIMEOUT_MS = 30_000;

export function IntakePanel({ text, onTextChange, onExtracted }: Props) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const tooLong = text.length > INTAKE_LIMITS.maxChars;

  async function extract() {
    setStatus({ kind: "loading" });
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: text }),
        signal: AbortSignal.timeout(CLIENT_TIMEOUT_MS),
      });
      const body = (await res.json()) as IntakeResponse;
      if (body.ok) {
        onExtracted(body.lines);
        setStatus({ kind: "done", count: body.lines.length, warnings: body.warnings });
      } else {
        setStatus({ kind: "failed", message: body.message });
      }
    } catch (error) {
      const timedOut = error instanceof DOMException && error.name === "TimeoutError";
      setStatus({
        kind: "failed",
        message: timedOut ? FAILURE_MESSAGES.timeout : FAILURE_MESSAGES.llm_error,
      });
    }
  }

  return (
    <section aria-labelledby="intake-heading" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 id="intake-heading" className="text-lg font-semibold text-slate-900">
        Describe it in your own words
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        Our AI turns your description into the form below. You review every value before anything
        is calculated, and the maths never touches the AI.
      </p>

      <label htmlFor="intake-text" className="sr-only">
        Workload description
      </label>
      <textarea
        id="intake-text"
        rows={4}
        value={text}
        onChange={(e) => onTextChange(e.target.value)}
        placeholder={EXAMPLE}
        aria-describedby="intake-count"
        aria-invalid={tooLong}
        className="mt-4 block w-full resize-y rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-500 aria-[invalid=true]:border-rose-500"
      />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p id="intake-count" className={`text-xs ${tooLong ? "text-rose-700" : "text-slate-500"}`}>
          {text.length.toLocaleString()} / {INTAKE_LIMITS.maxChars.toLocaleString()} characters
        </p>
        <div className="flex gap-2">
          {text.length === 0 && (
            <button
              type="button"
              onClick={() => onTextChange(EXAMPLE)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Use example
            </button>
          )}
          <button
            type="button"
            onClick={extract}
            disabled={status.kind === "loading" || text.trim().length === 0 || tooLong}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {status.kind === "loading" ? "Reading your description…" : "Fill the form for me"}
          </button>
        </div>
      </div>

      <div aria-live="polite" className="mt-3 text-sm">
        {status.kind === "done" && (
          <div className="rounded-lg bg-emerald-50 px-4 py-3 text-emerald-900">
            <p>
              Added {status.count} workload {status.count === 1 ? "line" : "lines"} below. Check
              anything marked <strong>AI guess</strong>, <strong>Typical value</strong> or{" "}
              <strong>Needed</strong>.
            </p>
            {status.warnings.map((w) => (
              <p key={w} className="mt-1 text-amber-900">
                {w}
              </p>
            ))}
          </div>
        )}
        {status.kind === "failed" && (
          <p role="alert" className="rounded-lg bg-amber-50 px-4 py-3 text-amber-900">
            {status.message}
          </p>
        )}
      </div>
    </section>
  );
}
