import { getModel } from "@/lib/domain/catalog";
import type { QualityRequirement, TaskType } from "@/lib/domain/types";
import { count, usd } from "@/lib/format";
import { shareCopy, type PublicReport } from "@/lib/reports/public";
import { LeverChart } from "./LeverChart";
import { LineBreakdown } from "./LineBreakdown";
import { ShareButtons } from "./ShareButtons";
import Link from "next/link";

const TASK: Record<TaskType, string> = {
  chat: "Chat",
  classification: "Classification",
  summarisation: "Summarisation",
  codegen: "Code generation",
  rag: "RAG / Q&A",
  agentic: "Agentic",
};
const QUALITY: Record<QualityRequirement, string> = {
  frontier: "Must stay frontier",
  good_enough: "Good enough",
  cheapest: "Cheapest that works",
};

const date = (iso: string) =>
  new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

export function PublicReportView({ data, url }: { data: PublicReport; url: string }) {
  const { report, workload } = data;
  const copy = shareCopy(report);
  const share = report.currentMonthly > 0 ? Math.round((report.monthlySavings / report.currentMonthly) * 100) : 0;
  const shareText = copy.efficient
    ? "This LLM setup is already efficient, according to TokenTrim."
    : `TokenTrim found ${usd(report.monthlySavings)}/month in LLM savings for this workload.`;

  return (
    <>
      <section className="relative overflow-hidden bg-ink">
        <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" aria-hidden="true" />
        <div className="absolute -top-40 left-1/2 h-[24rem] w-[48rem] -translate-x-1/2 rounded-full bg-emerald-500/20 blur-3xl" aria-hidden="true" />
        <div className="relative mx-auto w-full max-w-5xl px-4 pb-14 pt-12 sm:px-6 sm:pt-16">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">LLM cost report</p>
          <h1 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-white sm:text-5xl">
            {copy.efficient ? (
              "This LLM setup is already efficient."
            ) : (
              <>
                <span className="text-emerald-400">{usd(report.monthlySavings)}</span> a month in savings found.
              </>
            )}
          </h1>
          <p className="mt-4 text-sm text-slate-400">
            {workload.length} {workload.length === 1 ? "workload" : "workloads"} · Created {date(data.createdAt)} · Prices
            checked {date(data.pricesChecked)}
          </p>

          <dl className="mt-8 grid gap-3 sm:grid-cols-3">
            {[
              { k: "Spend today", v: `${usd(report.currentMonthly)}/mo` },
              { k: "After optimising", v: `${usd(report.optimisedMonthly)}/mo` },
              { k: "Saving per year", v: `${usd(report.annualSavings)}`, sub: `${share}% of today's bill` },
            ].map((s, i) => (
              <div
                key={s.k}
                className={`rounded-xl p-4 ring-1 ${i === 2 && !copy.efficient ? "bg-emerald-400/10 ring-emerald-400/25" : "bg-white/[0.04] ring-white/10"}`}
              >
                <dt className="text-xs text-slate-400">{s.k}</dt>
                <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-white">{s.v}</dd>
                {s.sub && <dd className="mt-0.5 text-xs text-slate-400">{s.sub}</dd>}
              </div>
            ))}
          </dl>

          <div className="mt-8">
            <ShareButtons url={url} text={shareText} dark />
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-12 sm:px-6">
        {data.recomputed && (
          <p role="note" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            A model in this report is no longer in our price list, so the figures were recalculated with today&apos;s prices.
          </p>
        )}

        <section aria-labelledby="workload-heading" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 id="workload-heading" className="text-base font-semibold text-slate-900">
            The workload
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <caption className="sr-only">Workloads in this report</caption>
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                  <th scope="col" className="py-2 pr-3 font-medium">Workload</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Model today</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Requests / mo</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Tokens in / out</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Task</th>
                  <th scope="col" className="py-2 font-medium">Quality bar</th>
                </tr>
              </thead>
              <tbody>
                {workload.map((l) => (
                  <tr key={l.id} className="border-b border-slate-100 last:border-0">
                    <th scope="row" className="py-2.5 pr-3 font-medium text-slate-900">{l.label}</th>
                    <td className="py-2.5 pr-3 text-slate-700">{getModel(l.modelId).name}</td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{count(l.requestsPerMonth)}</td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                      {count(l.inputTokens)} / {count(l.outputTokens)}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700">{TASK[l.taskType]}</td>
                    <td className="py-2.5 text-slate-700">{QUALITY[l.quality]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {report.monthlySavings >= 0.005 && <LeverChart report={report} />}
        <LineBreakdown lines={report.lines} />

        <section className="relative overflow-hidden rounded-3xl bg-ink px-6 py-10 text-center sm:px-12">
          <div className="absolute -bottom-32 left-1/2 h-64 w-[36rem] -translate-x-1/2 rounded-full bg-emerald-500/25 blur-3xl" aria-hidden="true" />
          <h2 className="relative text-2xl font-semibold tracking-tight text-white sm:text-3xl">What would your bill look like?</h2>
          <p className="relative mx-auto mt-3 max-w-lg text-sm text-slate-300">
            Describe your own LLM workload and get the same breakdown in under a minute. Free, no sign-up.
          </p>
          <Link
            href="/#calculator"
            className="relative mt-6 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-3 text-sm font-semibold text-ink transition hover:bg-emerald-400"
          >
            Check my LLM bill <span aria-hidden="true">→</span>
          </Link>
        </section>

        <p className="text-xs leading-relaxed text-slate-500">
          Estimates use list prices on the date above and a 30-day month. Routing assumes a fixed share of easy requests per
          task type, and the Meterline discount is an assumed 20%. This page shows workload and cost figures only.
        </p>
      </div>
    </>
  );
}

export function ReportSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading report">
      <div className="bg-ink">
        <div className="mx-auto w-full max-w-5xl animate-pulse px-4 pb-14 pt-12 sm:px-6 sm:pt-16">
          <div className="h-3 w-28 rounded bg-white/10" />
          <div className="mt-4 h-10 w-2/3 rounded bg-white/10" />
          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-24 rounded-xl bg-white/[0.06]" />
            ))}
          </div>
        </div>
      </div>
      <div className="mx-auto w-full max-w-5xl animate-pulse space-y-6 px-4 py-12 sm:px-6">
        <div className="h-48 rounded-2xl bg-slate-200/60" />
        <div className="h-72 rounded-2xl bg-slate-200/60" />
      </div>
    </div>
  );
}
