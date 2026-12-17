"use client";

import { useState, type ReactNode } from "react";
import { MODELS, PROVIDERS, findModel } from "@/lib/domain/catalog";
import { LIMITS } from "@/lib/domain/schema";
import type { ProviderId, QualityRequirement, TaskType } from "@/lib/domain/types";
import type { DraftLine, FieldKey, LineErrors } from "@/lib/workload/draft";
import { ProvenanceBadge } from "./ProvenanceBadge";

const TASKS: { value: TaskType; label: string }[] = [
  { value: "chat", label: "Chat" },
  { value: "classification", label: "Classification / extraction" },
  { value: "summarisation", label: "Summarisation" },
  { value: "codegen", label: "Code generation" },
  { value: "rag", label: "RAG / Q&A" },
  { value: "agentic", label: "Agentic / multi-step" },
];

const QUALITY: { value: QualityRequirement; label: string }[] = [
  { value: "frontier", label: "Must stay frontier" },
  { value: "good_enough", label: "Good enough is fine" },
  { value: "cheapest", label: "Cheapest that works" },
];

const inputClass =
  "mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm transition " +
  "placeholder:text-slate-400 hover:border-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/15 " +
  "aria-[invalid=true]:border-rose-500";

interface Props {
  line: DraftLine;
  index: number;
  errors?: LineErrors;
  canRemove: boolean;
  onChange: (line: DraftLine) => void;
  onRemove: () => void;
}

function Field({
  id,
  label,
  hint,
  error,
  badge,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  badge?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="flex items-center text-xs font-medium text-slate-700">
        {label}
        {badge}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function LineEditor({ line, index, errors = {}, canRemove, onChange, onRemove }: Props) {
  const current = findModel(line.modelId);
  // Provider is only UI state: the line stores the model, which implies the provider.
  const [pickedProvider, setPickedProvider] = useState<ProviderId>(current?.provider ?? "openai");
  const provider = current?.provider ?? pickedProvider;
  const fid = (key: string) => `line-${line.id}-${key}`;

  /** Update one field. A field the user touches is theirs, so its badge goes. */
  function set<K extends keyof DraftLine>(key: K, value: DraftLine[K]) {
    const provenance = { ...line.provenance };
    if (key in provenance) delete provenance[key as FieldKey];
    onChange({ ...line, [key]: value, provenance });
  }

  const numberValue = (n: number | null) => (n === null ? "" : String(n));
  const parseNumber = (raw: string): number | null => {
    if (raw.trim() === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  };
  const describedBy = (key: string, hint: boolean) =>
    errors[key as keyof LineErrors] ? `${fid(key)}-error` : hint ? `${fid(key)}-hint` : undefined;

  return (
    <fieldset className="animate-rise rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow focus-within:border-slate-300 focus-within:shadow-md sm:p-6">
      <legend className="sr-only">Workload line {index + 1}</legend>
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <Field id={fid("label")} label={`Line ${index + 1} name`} error={errors.label}>
            <input
              id={fid("label")}
              className={inputClass}
              value={line.label}
              maxLength={LIMITS.maxLabelLength}
              aria-invalid={!!errors.label}
              aria-describedby={describedBy("label", false)}
              onChange={(e) => set("label", e.target.value)}
            />
          </Field>
        </div>
        {canRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="mt-5 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 hover:text-rose-700"
            aria-label={`Remove ${line.label || `line ${index + 1}`}`}
          >
            Remove
          </button>
        )}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field id={fid("provider")} label="Provider">
          <select
            id={fid("provider")}
            className={inputClass}
            value={provider}
            onChange={(e) => {
              setPickedProvider(e.target.value as ProviderId);
              set("modelId", "");
            }}
          >
            {PROVIDERS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>

        <Field
          id={fid("modelId")}
          label="Current model"
          error={errors.modelId}
          badge={<ProvenanceBadge provenance={line.provenance.modelId} />}
        >
          <select
            id={fid("modelId")}
            className={inputClass}
            value={line.modelId}
            aria-invalid={!!errors.modelId}
            aria-describedby={describedBy("modelId", false)}
            onChange={(e) => set("modelId", e.target.value)}
          >
            <option value="">Choose a model…</option>
            {MODELS.filter((m) => m.provider === provider).map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
                {m.legacy ? " (older)" : ""}
              </option>
            ))}
          </select>
        </Field>

        <Field
          id={fid("requestsPerMonth")}
          label="Requests per month"
          error={errors.requestsPerMonth}
          badge={<ProvenanceBadge provenance={line.provenance.requestsPerMonth} />}
        >
          <input
            id={fid("requestsPerMonth")}
            type="number"
            inputMode="numeric"
            min={1}
            placeholder="e.g. 40000"
            className={inputClass}
            value={numberValue(line.requestsPerMonth)}
            aria-invalid={!!errors.requestsPerMonth}
            aria-describedby={describedBy("requestsPerMonth", false)}
            onChange={(e) => set("requestsPerMonth", parseNumber(e.target.value))}
          />
        </Field>

        <Field
          id={fid("taskType")}
          label="Task type"
          badge={<ProvenanceBadge provenance={line.provenance.taskType} />}
        >
          <select
            id={fid("taskType")}
            className={inputClass}
            value={line.taskType}
            onChange={(e) => set("taskType", e.target.value as TaskType)}
          >
            {TASKS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>

        <Field
          id={fid("inputTokens")}
          label="Avg input tokens / request"
          hint="Prompt + context. ~4 characters per token."
          error={errors.inputTokens}
          badge={<ProvenanceBadge provenance={line.provenance.inputTokens} />}
        >
          <input
            id={fid("inputTokens")}
            type="number"
            inputMode="numeric"
            min={1}
            placeholder="e.g. 2000"
            className={inputClass}
            value={numberValue(line.inputTokens)}
            aria-invalid={!!errors.inputTokens}
            aria-describedby={describedBy("inputTokens", true)}
            onChange={(e) => set("inputTokens", parseNumber(e.target.value))}
          />
        </Field>

        <Field
          id={fid("outputTokens")}
          label="Avg output tokens / request"
          error={errors.outputTokens}
          badge={<ProvenanceBadge provenance={line.provenance.outputTokens} />}
        >
          <input
            id={fid("outputTokens")}
            type="number"
            inputMode="numeric"
            min={0}
            placeholder="e.g. 400"
            className={inputClass}
            value={numberValue(line.outputTokens)}
            aria-invalid={!!errors.outputTokens}
            aria-describedby={describedBy("outputTokens", false)}
            onChange={(e) => set("outputTokens", parseNumber(e.target.value))}
          />
        </Field>

        <Field
          id={fid("quality")}
          label="Quality requirement"
          badge={<ProvenanceBadge provenance={line.provenance.quality} />}
        >
          <select
            id={fid("quality")}
            className={inputClass}
            value={line.quality}
            onChange={(e) => set("quality", e.target.value as QualityRequirement)}
          >
            {QUALITY.map((q) => (
              <option key={q.value} value={q.value}>
                {q.label}
              </option>
            ))}
          </select>
        </Field>

        <PercentField
          id={fid("cachedPrefixShare")}
          label="Repeated prefix"
          hint="Share of input that's identical every time (system prompt, fixed context)."
          value={line.cachedPrefixShare}
          badge={<ProvenanceBadge provenance={line.provenance.cachedPrefixShare} />}
          onChange={(v) => set("cachedPrefixShare", v)}
        />

        <PercentField
          id={fid("batchShare")}
          label="Can wait up to 24h"
          hint="Share of requests that aren't time-sensitive (nightly jobs, backfills)."
          value={line.batchShare}
          badge={<ProvenanceBadge provenance={line.provenance.batchShare} />}
          onChange={(v) => set("batchShare", v)}
        />
      </div>
    </fieldset>
  );
}

function PercentField({
  id,
  label,
  hint,
  value,
  badge,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  value: number;
  badge: ReactNode;
  onChange: (share: number) => void;
}) {
  const pct = Math.round(value * 100);
  return (
    <Field id={id} label={label} hint={hint} badge={badge}>
      <div className="mt-1 flex items-center gap-3">
        <input
          id={id}
          type="range"
          min={0}
          max={100}
          step={5}
          value={pct}
          aria-describedby={`${id}-hint`}
          aria-valuetext={`${pct}%`}
          className="h-2 flex-1 cursor-pointer accent-emerald-600"
          onChange={(e) => onChange(Number(e.target.value) / 100)}
        />
        <output htmlFor={id} className="w-12 text-right font-mono text-sm tabular-nums text-slate-700">
          {pct}%
        </output>
      </div>
    </Field>
  );
}
