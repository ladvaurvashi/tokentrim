"use client";

import { useState } from "react";
import { LIMITS } from "@/lib/domain/schema";
import type { WorkloadLine } from "@/lib/domain/types";
import { emptyDraft, validateDrafts, type DraftLine, type LineErrors } from "@/lib/workload/draft";
import { IntakePanel } from "./IntakePanel";
import { LineEditor } from "./LineEditor";
import { useWorkloadForm } from "./workloadStore";

/** A line the user hasn't touched yet can be replaced by AI-extracted lines. */
export function isPristine(line: DraftLine): boolean {
  return line.modelId === "" && line.requestsPerMonth === null;
}

export function WorkloadSection({ onCalculate }: { onCalculate: (lines: WorkloadLine[]) => void }) {
  const { form, setIntakeText, setLines } = useWorkloadForm();
  const [errors, setErrors] = useState<LineErrors[]>([]);
  const [summary, setSummary] = useState<string | null>(null);

  function addExtracted(extracted: DraftLine[]) {
    setErrors([]);
    setLines((lines) => [...lines.filter((l) => !isPristine(l)), ...extracted].slice(0, LIMITS.maxLines));
  }

  function calculate() {
    const result = validateDrafts(form.lines);
    if (result.ok) {
      setErrors([]);
      setSummary(null);
      onCalculate(result.lines);
    } else {
      setErrors(result.errors);
      const bad = result.errors.filter((e) => Object.keys(e).length > 0).length;
      setSummary(`${bad} ${bad === 1 ? "line needs" : "lines need"} attention before we can calculate.`);
    }
  }

  return (
    <div className="space-y-6">
      <IntakePanel text={form.intakeText} onTextChange={setIntakeText} onExtracted={addExtracted} />

      <section aria-labelledby="form-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 id="form-heading" className="text-lg font-semibold text-slate-900">
              Your workload
            </h3>
            <p className="mt-1 text-sm text-slate-600">One line per use of an LLM.</p>
          </div>
          <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            Saved in this browser as you type
          </p>
        </div>

        {form.lines.map((line, index) => (
          <LineEditor
            key={line.id}
            line={line}
            index={index}
            errors={errors[index]}
            canRemove={form.lines.length > 1}
            onChange={(next) => setLines((lines) => lines.map((l) => (l.id === next.id ? next : l)))}
            onRemove={() => {
              setErrors([]);
              setLines((lines) => lines.filter((l) => l.id !== line.id));
            }}
          />
        ))}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={form.lines.length >= LIMITS.maxLines}
            onClick={() => setLines((lines) => [...lines, emptyDraft(lines.length)])}
            className="rounded-lg border border-dashed border-slate-300 bg-white/50 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-emerald-500 hover:bg-white hover:text-emerald-800 disabled:opacity-50"
          >
            + Add another workload
          </button>
          <button
            type="button"
            onClick={calculate}
            className="group ml-auto inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.98]"
          >
            Calculate my savings
            <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>
          </button>
        </div>
        <p aria-live="polite" className="text-sm text-rose-700">
          {summary}
        </p>
      </section>
    </div>
  );
}
