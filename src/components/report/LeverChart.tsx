import type { Report } from "@/lib/engine/report";
import { usd } from "@/lib/format";

/**
 * Horizontal waterfall: today's spend, minus each lever's *marginal* saving in the
 * order the engine applies them, down to the optimised spend. Because each lever
 * is measured after the previous one, the steps add up exactly; nothing is
 * counted twice. Meterline's discount is shown after a divider, as optional.
 *
 * Plain HTML/CSS (no chart library): server-renderable, tiny, and the hover
 * detail is CSS-only so it also works on keyboard focus.
 * Colors: totals are neutral context; savings are one validated series (#059669).
 */

type Row =
  | { kind: "total"; label: string; value: number }
  | { kind: "step"; label: string; saving: number; from: number; note: string };

const LEVER_NOTES = {
  downgrade: "Cheapest model whose quality tier meets your requirement for the task.",
  routing: "Easy share of requests sent to a small model from the same provider.",
  caching: "Repeated prompt prefix billed at the provider's cache price, on the final model.",
  batch: "Requests that can wait 24h moved to batch pricing.",
  meterline: "Assumed flat 20% committed-use discount on the optimised bill.",
};

export function buildRows(report: Report): Row[] {
  const c = report.contributions;
  let running = report.currentMonthly;
  const step = (label: string, saving: number, note: string): Row => {
    const row: Row = { kind: "step", label, saving, from: running, note };
    running -= saving;
    return row;
  };
  return [
    { kind: "total", label: "Spend today", value: report.currentMonthly },
    step("Model downgrade", c.downgrade, LEVER_NOTES.downgrade),
    step("Routing", c.routing, LEVER_NOTES.routing),
    step("Prompt caching", c.caching, LEVER_NOTES.caching),
    step("Batch pricing", c.batch, LEVER_NOTES.batch),
    { kind: "total", label: "Optimised", value: report.optimisedMonthly },
    step("Meterline 20%", c.meterline, LEVER_NOTES.meterline),
    { kind: "total", label: "With Meterline", value: report.optimisedMonthly - c.meterline },
  ];
}

const pctOf = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);

export function LeverChart({ report }: { report: Report }) {
  const rows = buildRows(report);
  const max = report.currentMonthly;

  return (
    <figure aria-labelledby="lever-chart-title" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <figcaption>
        <h3 id="lever-chart-title" className="text-base font-semibold text-slate-900">
          Where the savings come from
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          Monthly cost after each lever, applied in this order. Each step is measured after the
          one before it, so the steps add up exactly to your total saving.
        </p>
      </figcaption>

      <ol className="mt-5 space-y-1.5">
        {rows.map((row, i) => {
          const tipId = `lever-tip-${i}`;
          const isMeterline = row.label.startsWith("Meterline") || row.label === "With Meterline";
          const divider = row.label === "Meterline 20%";
          const left = row.kind === "total" ? 0 : pctOf(row.from - row.saving, max);
          const width = row.kind === "total" ? pctOf(row.value, max) : pctOf(row.saving, max);
          const value = row.kind === "total" ? usd(row.value) : row.saving > 0.005 ? `−${usd(row.saving)}` : "$0";
          const tip =
            row.kind === "total"
              ? `${row.label}: ${usd(row.value)} per month`
              : row.saving > 0.005
                ? `${row.label} saves ${usd(row.saving)}/mo (${pctOf(row.saving, max).toFixed(0)}% of today's bill). ${row.note}`
                : `${row.label}: no saving for this workload. ${row.note}`;
          return (
            <li key={row.label} className={divider ? "mt-4 border-t border-slate-200 pt-4" : undefined}>
              <div
                tabIndex={0}
                aria-describedby={tipId}
                className="group relative grid grid-cols-[7.5rem_1fr_4.5rem] items-center gap-3 rounded-md px-1 py-1 outline-none hover:bg-slate-50 focus-visible:bg-slate-50 sm:grid-cols-[9rem_1fr_5.5rem]"
              >
                <span className={`truncate text-sm ${row.kind === "total" ? "font-semibold text-slate-900" : "text-slate-700"} ${isMeterline ? "italic" : ""}`}>
                  {row.label}
                </span>
                <span className="relative block h-5">
                  {width > 0.05 ? (
                    <span
                      className={`animate-grow-x absolute top-0 h-5 rounded-[4px] ${row.kind === "total" ? "bg-slate-400" : "bg-emerald-600"}`}
                      style={{ left: `${left}%`, width: `max(${width}%, 3px)`, animationDelay: `${i * 90}ms` }}
                    />
                  ) : (
                    <span className="absolute inset-y-0 left-0 flex items-center text-xs text-slate-500">
                      no saving here
                    </span>
                  )}
                </span>
                <span className="text-right font-mono text-sm tabular-nums text-slate-900">{value}</span>
                <span
                  role="tooltip"
                  id={tipId}
                  className="pointer-events-none absolute left-1/2 top-full z-10 mt-1 hidden w-72 -translate-x-1/2 rounded-lg bg-slate-900 px-3 py-2 text-xs leading-relaxed text-white shadow-lg group-hover:block group-focus-visible:block"
                >
                  {tip}
                </span>
              </div>
            </li>
          );
        })}
      </ol>

      <details className="mt-5 text-sm">
        <summary className="cursor-pointer font-medium text-slate-700">Show as table</summary>
        <table className="mt-3 w-full text-left text-sm">
          <caption className="sr-only">Monthly cost after each lever</caption>
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <th scope="col" className="py-2">Step</th>
              <th scope="col" className="py-2 text-right">Saving / month</th>
              <th scope="col" className="py-2 text-right">Cost after / month</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-b border-slate-100">
                <th scope="row" className="py-2 font-normal text-slate-800">{row.label}</th>
                <td className="py-2 text-right font-mono tabular-nums">
                  {row.kind === "step" ? usd(row.saving) : "—"}
                </td>
                <td className="py-2 text-right font-mono tabular-nums">
                  {usd(row.kind === "total" ? row.value : row.from - row.saving)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
