import { getModel } from "@/lib/domain/catalog";
import type { Tier } from "@/lib/domain/types";
import type { LineReport } from "@/lib/engine/report";
import { usd } from "@/lib/format";

const TIER_LABEL: Record<Tier, string> = {
  frontier: "Frontier",
  strong: "Strong",
  basic: "Basic",
  unsuitable: "Not suitable",
};

function Tag({ tone, children }: { tone: "green" | "gray"; children: string }) {
  const cls =
    tone === "green"
      ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
      : "bg-slate-100 text-slate-700 ring-slate-200";
  return <span className={`ml-2 rounded px-1.5 py-0.5 text-[11px] font-medium ring-1 ${cls}`}>{children}</span>;
}

function Recommendation({ line }: { line: LineReport }) {
  const current = getModel(line.currentModelId);
  const target = getModel(line.plan.targetModelId);
  const router = line.plan.routerModelId ? getModel(line.plan.routerModelId) : null;
  if (target.id === current.id && !router) return <span>Keep {current.name}</span>;
  return (
    <span>
      {current.name} <span aria-hidden="true">→</span>
      <span className="sr-only">to</span> <strong className="font-semibold">{target.name}</strong>
      {router && (
        <>
          {" "}+ {Math.round(line.plan.routingShare * 100)}% routed to {router.name}
        </>
      )}
    </span>
  );
}

function LineCard({ line }: { line: LineReport }) {
  const baseline = line.plan.stages.baseline;
  const share = baseline > 0 ? Math.round((line.savings / baseline) * 100) : 0;
  const headingId = `line-${line.lineId}-heading`;

  return (
    <article aria-labelledby={headingId} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h3 id={headingId} className="text-base font-semibold text-slate-900">
          {line.label}
        </h3>
        <p className="text-sm text-slate-700">
          <Recommendation line={line} />
        </p>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-3 text-center sm:p-4">
        <div>
          <dt className="text-xs text-slate-600">Today</dt>
          <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums sm:text-base">{usd(baseline)}/mo</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-600">Optimised</dt>
          <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums sm:text-base">{usd(line.optimisedCost)}/mo</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-600">You save</dt>
          <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-emerald-800 sm:text-base">
            {usd(line.savings)} <span className="text-xs font-normal text-slate-600">({share}%)</span>
          </dd>
        </div>
      </dl>

      <p className="mt-4 text-sm leading-relaxed text-slate-700">
        <span className="font-medium text-slate-900">Why: </span>
        {line.reason}
      </p>

      <p id={`${headingId}-alts`} className="mt-5 text-xs text-slate-600">
        Three cheapest models that meet your quality bar, each priced on its own with caching and batch
        where they help (no routing).
      </p>

      {/* Phones: stacked cards. The table below is display:none here, so nothing is read twice. */}
      <ul aria-labelledby={`${headingId}-alts`} className="mt-2 divide-y divide-slate-100 sm:hidden">
        {line.alternatives.map((alt, i) => (
          <li key={alt.modelId} className="py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-medium text-slate-900">
                {alt.modelName}
                {i === 0 && <Tag tone="green">cheapest</Tag>}
                {alt.isCurrent && <Tag tone="gray">current</Tag>}
              </span>
              <span className="whitespace-nowrap font-mono text-sm tabular-nums text-slate-900">{usd(alt.monthlyCost)}/mo</span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              <span className="text-slate-800">{TIER_LABEL[alt.tier]} tier.</span> {alt.tradeOff}
            </p>
          </li>
        ))}
      </ul>

      <div className="mt-2 hidden sm:block">
        <table aria-labelledby={`${headingId}-alts`} className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <th scope="col" className="py-2 pr-3 font-medium">Model</th>
              <th scope="col" className="py-2 pr-3 font-medium">Tier</th>
              <th scope="col" className="whitespace-nowrap py-2 pr-3 text-right font-medium">Per month</th>
              <th scope="col" className="py-2 font-medium">Trade-off</th>
            </tr>
          </thead>
          <tbody>
            {line.alternatives.map((alt, i) => (
              <tr key={alt.modelId} className="border-b border-slate-100 align-top last:border-0">
                <th scope="row" className="whitespace-nowrap py-2.5 pr-3 font-medium text-slate-900">
                  {alt.modelName}
                  {i === 0 && <Tag tone="green">cheapest</Tag>}
                  {alt.isCurrent && <Tag tone="gray">current</Tag>}
                </th>
                <td className="py-2.5 pr-3 text-slate-700">{TIER_LABEL[alt.tier]}</td>
                <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-900">{usd(alt.monthlyCost)}</td>
                <td className="py-2.5 text-slate-600">{alt.tradeOff}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </article>
  );
}

export function LineBreakdown({ lines }: { lines: LineReport[] }) {
  return (
    <section aria-labelledby="breakdown-heading" className="space-y-4">
      <h3 id="breakdown-heading" className="text-base font-semibold text-slate-900">
        Line by line
      </h3>
      {lines.map((line) => (
        <LineCard key={line.lineId} line={line} />
      ))}
    </section>
  );
}
