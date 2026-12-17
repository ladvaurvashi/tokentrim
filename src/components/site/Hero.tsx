import { MODELS, PRICES_CHECKED_ON, PROVIDERS } from "@/lib/domain/catalog";
import type { WorkloadLine } from "@/lib/domain/types";
import { buildReport } from "@/lib/engine/report";
import { usd } from "@/lib/format";

/**
 * The preview card is not a mock-up: it is the real engine run (at build time)
 * on the example description users can load into the calculator.
 */
const EXAMPLE_LINES: WorkloadLine[] = [
  {
    id: "ex-1",
    label: "Support bot",
    modelId: "gpt-4.1",
    requestsPerMonth: 40_000,
    inputTokens: 3000,
    outputTokens: 300,
    taskType: "chat",
    quality: "good_enough",
    cachedPrefixShare: 0.6,
    batchShare: 0,
  },
  {
    id: "ex-2",
    label: "Nightly ticket tagging",
    modelId: "gpt-4.1",
    requestsPerMonth: 200_000,
    inputTokens: 500,
    outputTokens: 15,
    taskType: "classification",
    quality: "cheapest",
    cachedPrefixShare: 0,
    batchShare: 1,
  },
];

const example = buildReport(EXAMPLE_LINES);
const LEVER_ROWS = [
  { key: "downgrade", label: "Cheaper model that meets the bar" },
  { key: "routing", label: "Route easy requests" },
  { key: "caching", label: "Prompt caching" },
  { key: "batch", label: "Batch pricing" },
] as const;

const activeModels = MODELS.filter((m) => !m.legacy).length;
const checkedOn = new Date(`${PRICES_CHECKED_ON}T00:00:00Z`).toLocaleDateString("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function PreviewCard() {
  const share = Math.round((example.monthlySavings / example.currentMonthly) * 100);
  const max = Math.max(...LEVER_ROWS.map((r) => example.contributions[r.key]), 1);
  return (
    <div className="animate-rise rounded-2xl border border-white/10 bg-white/[0.04] p-5 shadow-2xl shadow-black/40 ring-1 ring-white/5 backdrop-blur sm:p-6" style={{ animationDelay: "120ms" }}>
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Example estimate</p>
        <span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/20">
          −{share}% per month
        </span>
      </div>
      <p className="mt-3 text-sm text-slate-300">Support bot on GPT-4.1 + nightly ticket tagging</p>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/10">
          <p className="text-xs text-slate-400">Today</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-white">
            {usd(example.currentMonthly)}
            <span className="text-xs font-normal text-slate-400">/mo</span>
          </p>
        </div>
        <div className="rounded-xl bg-emerald-400/10 p-3 ring-1 ring-emerald-400/20">
          <p className="text-xs text-emerald-200">Optimised</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-white">
            {usd(example.optimisedMonthly)}
            <span className="text-xs font-normal text-emerald-200">/mo</span>
          </p>
        </div>
      </div>

      <ul className="mt-5 space-y-3" aria-label="Saving by lever in the example">
        {LEVER_ROWS.map((row, i) => {
          const value = example.contributions[row.key];
          return (
            <li key={row.key}>
              <div className="flex justify-between text-xs">
                <span className="text-slate-300">{row.label}</span>
                <span className="font-mono tabular-nums text-slate-200">{value > 0.005 ? `−${usd(value)}` : "—"}</span>
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-white/10">
                {value > 0.005 && (
                  <div
                    className="animate-grow-x h-1.5 rounded-full bg-emerald-400"
                    style={{ width: `${Math.max((value / max) * 100, 2)}%`, animationDelay: `${300 + i * 120}ms` }}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-5 border-t border-white/10 pt-4 text-xs text-slate-400">
        Computed by the same engine you&apos;re about to use. Try it with this example below.
      </p>
    </div>
  );
}

export function Hero() {
  return (
    <section id="top" className="relative overflow-hidden bg-ink">
      <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" aria-hidden="true" />
      <div className="absolute -top-40 left-1/2 h-[28rem] w-[56rem] -translate-x-1/2 rounded-full bg-emerald-500/20 blur-3xl" aria-hidden="true" />

      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pb-20 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-[1.1fr_0.9fr] lg:pb-28">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-slate-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
            Free · No sign-up · Prices checked {checkedOn}
          </p>
          <h1 className="mt-6 text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-6xl">
            Find out what your LLM bill <span className="text-emerald-400">should</span> be.
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
            Describe your workload in plain English. TokenTrim prices it against {activeModels} current
            models from {PROVIDERS.length} providers and shows which changes cut the bill (cheaper models,
            caching, batch, routing) and exactly why.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#calculator"
              className="group inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-3 text-sm font-semibold text-ink shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
            >
              Estimate my savings
              <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>
            </a>
            <a
              href="#how-it-works"
              className="inline-flex items-center rounded-lg border border-white/15 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/5"
            >
              How it works
            </a>
          </div>
          <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-white/10 pt-6">
            {[
              { k: "Models priced", v: String(MODELS.length) },
              { k: "Providers", v: String(PROVIDERS.length) },
              { k: "Time to result", v: "< 1 min" },
            ].map((s) => (
              <div key={s.k}>
                <dt className="text-xs text-slate-400">{s.k}</dt>
                <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-white">{s.v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <PreviewCard />
      </div>
    </section>
  );
}
