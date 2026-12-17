"use client";

import { useState } from "react";
import { INTAKE_LIMITS } from "@/lib/guard/limits";
import { FAILURE_MESSAGES, type IntakeResponse } from "@/lib/intake/types";
import type { DraftLine } from "@/lib/workload/draft";

const EXAMPLE =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

const SAMPLES = [
  { label: "Support bot + tagging", text: EXAMPLE },
  {
    label: "Code review agent",
    text: "Our code review agent runs on Claude Opus for about 30k pull requests a month, around 8k tokens in and 1k out each. Quality has to stay top tier.",
  },
  {
    label: "Docs Q&A",
    text: "RAG assistant over our docs using Claude Sonnet, roughly 20k questions a month with 4k tokens of retrieved context. Good enough answers are fine.",
  },
];

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 00-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function Sparkle() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9L12 2zM19 15l.9 2.6 2.6.9-2.6.9L19 22l-.9-2.6-2.6-.9 2.6-.9L19 15z" />
    </svg>
  );
}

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
  const canSubmit = status.kind !== "loading" && text.trim().length > 0 && !tooLong;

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
    <section aria-labelledby="intake-heading" className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 via-teal-400 to-sky-400" aria-hidden="true" />
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">
          <Sparkle />
        </span>
        <h3 id="intake-heading" className="text-lg font-semibold text-slate-900">
          Describe it in your own words
        </h3>
      </div>
      <p className="mt-2 text-sm text-slate-600">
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
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && canSubmit) {
            e.preventDefault();
            void extract();
          }
        }}
        aria-invalid={tooLong}
        className="mt-4 block w-full resize-y rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-900 transition placeholder:text-slate-500 hover:border-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/15 aria-[invalid=true]:border-rose-500"
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-500">Try:</span>
        {SAMPLES.map((sample) => (
          <button
            key={sample.label}
            type="button"
            onClick={() => onTextChange(sample.text)}
            aria-pressed={text === sample.text}
            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-emerald-400 hover:text-emerald-800 aria-pressed:border-emerald-500 aria-pressed:bg-emerald-50 aria-pressed:text-emerald-800"
          >
            {sample.label}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p id="intake-count" className={`text-xs ${tooLong ? "text-rose-700" : "text-slate-500"}`}>
          {text.length.toLocaleString()} / {INTAKE_LIMITS.maxChars.toLocaleString()} characters
          <span className="hidden sm:inline"> · Ctrl + Enter to send</span>
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={extract}
            disabled={!canSubmit}
            aria-busy={status.kind === "loading"}
            className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {status.kind === "loading" ? <Spinner /> : <Sparkle />}
            {status.kind === "loading" ? "Reading your description…" : "Fill the form for me"}
          </button>
        </div>
      </div>

      <div aria-live="polite" className="mt-3 text-sm">
        {status.kind === "done" && (
          <div className="animate-rise rounded-lg bg-emerald-50 px-4 py-3 text-emerald-900 ring-1 ring-emerald-100">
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
          <p role="alert" className="animate-rise rounded-lg bg-amber-50 px-4 py-3 text-amber-900 ring-1 ring-amber-100">
            {status.message}
          </p>
        )}
      </div>
    </section>
  );
}
