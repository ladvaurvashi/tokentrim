import type { ReactNode } from "react";
import { MODELS, PRICES_CHECKED_ON, PROVIDERS } from "@/lib/domain/catalog";
import { METERLINE_DISCOUNT } from "@/lib/engine/assumptions";
import { Logo } from "./Logo";
import Link from "next/link";

const REPO = "https://github.com/ladvaurvashi/tokentrim";

function SectionHeading({ eyebrow, title, intro }: { eyebrow: string; title: string; intro?: ReactNode }) {
  return (
    <div className="max-w-2xl">
      <p className="text-sm font-semibold text-emerald-700">{eyebrow}</p>
      <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">{title}</h2>
      {intro && <p className="mt-4 text-base leading-relaxed text-slate-600">{intro}</p>}
    </div>
  );
}

/* ---------- How it works ---------- */

const STEPS = [
  {
    title: "Describe your workload",
    body: "Write it the way you'd explain it to a colleague, or fill in the form directly. The AI only reads your text into fields; it never does the maths.",
  },
  {
    title: "Check every value",
    body: "Anything the AI guessed or filled with a typical value is badged, so you can see and fix it before anything is calculated.",
  },
  {
    title: "Get a costed plan",
    body: "A deterministic engine prices every option against official list prices and shows each saving, the reason for it, and the trade-off.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="border-t border-slate-200 bg-white py-20 sm:py-24">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <SectionHeading eyebrow="How it works" title="From a sentence to a costed plan in under a minute." />
        <ol className="mt-12 grid gap-6 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="relative rounded-2xl border border-slate-200 bg-slate-50/60 p-6 transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink font-mono text-sm font-semibold text-white">
                {i + 1}
              </span>
              <h3 className="mt-5 text-lg font-semibold text-slate-900">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------- Levers ---------- */

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const LEVERS = [
  {
    name: "Right-size the model",
    icon: icon("M4 17l6-6 4 4 6-8M14 7h6v6"),
    body: "Move each workload to the cheapest model whose benchmark tier meets your quality bar for that task, not the one you started with.",
  },
  {
    name: "Route easy requests",
    icon: icon("M6 3v6a6 6 0 006 6h6M15 12l3 3-3 3M6 21v-4"),
    body: "Send the easiest share of traffic to a small model from the same provider. Shares are conservative and taken from published routing research.",
  },
  {
    name: "Cache the repeated prompt",
    icon: icon("M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 7v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"),
    body: "Bill a long system prompt at the cache price. We count cache writes per time window and refuse caching when it would cost more.",
  },
  {
    name: "Batch what can wait",
    icon: icon("M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z"),
    body: "Overnight jobs at batch prices, about half the list price. Stacked with caching only where the provider publishes a stacked price.",
  },
];

export function Levers() {
  return (
    <section id="levers" className="border-t border-slate-200 bg-slate-50 py-20 sm:py-24">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <SectionHeading
          eyebrow="Savings levers"
          title="Four levers, applied in order, never double-counted."
          intro="Each lever is priced after the one before it, so the savings in your report add up exactly to the total. No lever is counted twice, and none is applied where it would raise the bill."
        />
        <div className="mt-12 grid gap-5 sm:grid-cols-2">
          {LEVERS.map((lever, i) => (
            <article key={lever.name} className="group flex gap-4 rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-emerald-300 hover:shadow-md">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100 transition group-hover:bg-emerald-600 group-hover:text-white">
                {lever.icon}
              </span>
              <div>
                <h3 className="font-semibold text-slate-900">
                  <span className="mr-2 font-mono text-xs text-slate-400">0{i + 1}</span>
                  {lever.name}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{lever.body}</p>
              </div>
            </article>
          ))}
        </div>
        <p className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white/60 px-5 py-4 text-sm text-slate-600">
          <span className="font-semibold text-slate-900">Then, optionally: </span>
          Meterline runs the optimised workload on committed capacity for about{" "}
          {Math.round(METERLINE_DISCOUNT * 100)}% less. It&apos;s always shown separately, after everything
          you can do yourself.
        </p>
      </div>
    </section>
  );
}

/* ---------- Coverage ---------- */

const perM = (n: number) => (n < 1 ? `$${n.toFixed(2)}` : `$${n.toFixed(n % 1 === 0 ? 0 : 2)}`);

export function Coverage() {
  const rows = PROVIDERS.map((p) => {
    const models = MODELS.filter((m) => m.provider === p.id && !m.legacy);
    const inputs = models.map((m) => m.pricing.inputPerM);
    return {
      ...p,
      count: models.length,
      cheapest: Math.min(...inputs),
      dearest: Math.max(...inputs),
      caching: models.some((m) => m.pricing.cacheReadPerM !== null),
      batch: models.some((m) => m.pricing.batchInputPerM !== null),
    };
  });
  const yes = <span className="text-emerald-700">Yes</span>;
  const no = <span className="text-slate-400">No</span>;

  return (
    <section id="coverage" className="border-t border-slate-200 bg-white py-20 sm:py-24">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <SectionHeading
          eyebrow="Coverage"
          title="Every price from the provider's own page."
          intro={
            <>
              {MODELS.length} models, including the legacy ones teams still run. Each price links to its
              source in{" "}
              <a href={`${REPO}/blob/main/PRICING_SOURCES.md`} className="font-medium text-emerald-700 underline underline-offset-2 hover:text-emerald-800">
                PRICING_SOURCES.md
              </a>
              , last checked {PRICES_CHECKED_ON}.
            </>
          }
        />
        <div className="mt-10 overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <caption className="sr-only">Providers and current models covered</caption>
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-5 py-3 font-medium">Provider</th>
                <th scope="col" className="px-5 py-3 font-medium">Current models</th>
                <th scope="col" className="px-5 py-3 font-medium">Input price / 1M tokens</th>
                <th scope="col" className="px-5 py-3 font-medium">Caching</th>
                <th scope="col" className="px-5 py-3 font-medium">Batch</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id} className="transition-colors hover:bg-slate-50">
                  <th scope="row" className="px-5 py-3.5 font-medium text-slate-900">{r.name}</th>
                  <td className="px-5 py-3.5 font-mono tabular-nums text-slate-700">{r.count}</td>
                  <td className="px-5 py-3.5 font-mono tabular-nums text-slate-700">
                    {r.cheapest === r.dearest ? perM(r.cheapest) : `${perM(r.cheapest)} – ${perM(r.dearest)}`}
                  </td>
                  <td className="px-5 py-3.5">{r.caching ? yes : no}</td>
                  <td className="px-5 py-3.5">{r.batch ? yes : no}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

/* ---------- FAQ ---------- */

const FAQS: { q: string; a: ReactNode }[] = [
  {
    q: "How accurate is this?",
    a: "It uses official list prices and the volumes you enter, with a 30-day month. Your real bill can differ with negotiated discounts, retries or long-context surcharges. Every assumption is written down in the repository, and the report shows its working line by line.",
  },
  {
    q: "How do you decide a cheaper model is good enough?",
    a: (
      <>
        Each model has a quality tier per task (frontier, strong, basic), based on public benchmarks
        from Artificial Analysis and LMArena. We only suggest models whose tier meets the bar you
        chose. The tiers and evidence are in{" "}
        <a href={`${REPO}/blob/main/MODEL_TIERS.md`} className="font-medium text-emerald-700 underline underline-offset-2">
          MODEL_TIERS.md
        </a>
        . Always test a switch on your own hardest cases first.
      </>
    ),
  },
  {
    q: "Is my data stored?",
    a: "Only if you ask. The form is saved in your browser, not on our servers. If you use “Fill the form for me”, your description goes to our server and to Google's Gemini API to be turned into fields, and we don't keep it; Google's free tier may use inputs to improve its products, so don't paste secrets, customer data or keys. A share link stores the workload and its results. Emailing yourself the report also stores your email and any optional details you add, in a separate table that public report pages never read. Your IP address is only kept in short-lived rate-limit counters.",
  },
  {
    q: "Is the AI doing the cost calculation?",
    a: "No. The AI only extracts fields from your text, and its output is validated in code. All prices and savings come from a deterministic engine with unit tests, so the same input always gives the same answer.",
  },
  {
    q: "Who is Meterline and why is it in my report?",
    a: `Meterline builds TokenTrim. It sells committed LLM capacity, which we assume is about ${Math.round(METERLINE_DISCOUNT * 100)}% cheaper than list price. The report shows everything you can do yourself first, and Meterline's extra saving separately, so you can ignore it.`,
  },
  {
    q: "Does it cost anything?",
    a: "No. TokenTrim is free and has no sign-up.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="border-t border-slate-200 bg-slate-50 py-20 sm:py-24">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr]">
        <SectionHeading eyebrow="FAQ" title="Questions teams ask first." />
        <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {FAQS.map((item) => (
            <details key={item.q} className="group px-6 py-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-md py-4 font-medium text-slate-900">
                {item.q}
                <svg className="chevron h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" />
                </svg>
              </summary>
              <div className="pb-5 text-sm leading-relaxed text-slate-600">{item.a}</div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- Final CTA + footer ---------- */

export function ClosingCta() {
  return (
    <section className="bg-white py-20">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-ink px-6 py-14 text-center sm:px-12">
          <div className="absolute -bottom-32 left-1/2 h-72 w-[40rem] -translate-x-1/2 rounded-full bg-emerald-500/25 blur-3xl" aria-hidden="true" />
          <h2 className="relative text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Your next invoice is already being written.
          </h2>
          <p className="relative mx-auto mt-4 max-w-xl text-slate-300">
            It takes under a minute to see what it should say.
          </p>
          <a
            href="#calculator"
            className="relative mt-8 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-3 text-sm font-semibold text-ink transition hover:bg-emerald-400"
          >
            Estimate my savings <span aria-hidden="true">→</span>
          </a>
        </div>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <Logo />
          <p className="mt-3 max-w-sm text-sm text-slate-500">
            Estimates from public list prices. Not a quote, and not financial advice.
          </p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
            <li><Link href="/#how-it-works" className="hover:text-slate-900">How it works</Link></li>
            <li><Link href="/#faq" className="hover:text-slate-900">FAQ</Link></li>
            <li><a href={`${REPO}/blob/main/PRICING_SOURCES.md`} className="hover:text-slate-900">Pricing sources</a></li>
            <li><a href={REPO} className="hover:text-slate-900">Source code</a></li>
          </ul>
        </nav>
      </div>
      <p className="border-t border-slate-100 py-5 text-center text-xs text-slate-500">
        © 2026 TokenTrim by Meterline
      </p>
    </footer>
  );
}
