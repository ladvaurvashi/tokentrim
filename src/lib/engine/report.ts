import { getModel } from "@/lib/domain/catalog";
import type { Model, QualityRequirement, TaskType, Tier, WorkloadLine } from "@/lib/domain/types";
import {
  EFFICIENT_SHARE,
  HIGH_SAVINGS_USD,
  LOW_SAVINGS_USD,
} from "./assumptions";
import {
  LEVERS,
  bestSingleModelCost,
  eligibleModels,
  planLine,
  type Lever,
  type LinePlan,
} from "./pipeline";

export type Verdict = "high" | "medium" | "low";

export interface Alternative {
  modelId: string;
  modelName: string;
  monthlyCost: number;
  tier: Tier;
  isCurrent: boolean;
  tradeOff: string;
}

export interface LineReport {
  lineId: string;
  label: string;
  currentModelId: string;
  plan: LinePlan;
  /** Monthly cost after every DIY lever (Meterline excluded). */
  optimisedCost: number;
  savings: number;
  reason: string;
  alternatives: Alternative[];
}

export interface Report {
  lines: LineReport[];
  currentMonthly: number;
  /** After downgrade, routing, caching and batch: what the team can do alone. */
  optimisedMonthly: number;
  monthlySavings: number;
  annualSavings: number;
  /** Extra monthly saving if the optimised bill ran on Meterline committed capacity. */
  meterlineExtraMonthly: number;
  contributions: Record<Lever, number>;
  verdict: Verdict;
}

const TASK_LABEL: Record<TaskType, string> = {
  chat: "chat",
  classification: "classification/extraction",
  summarisation: "summarisation",
  codegen: "code generation",
  rag: "RAG/Q&A",
  agentic: "agentic work",
};

const QUALITY_LABEL: Record<QualityRequirement, string> = {
  frontier: "must stay frontier",
  good_enough: "good enough is fine",
  cheapest: "cheapest that works",
};

const pct = (part: number, whole: number) =>
  whole > 0 ? Math.round((part / whole) * 100) : 0;

/** One deterministic sentence explaining the recommendation. No LLM involved. */
export function explain(line: WorkloadLine, plan: LinePlan): string {
  const current = getModel(line.modelId);
  const target = getModel(plan.targetModelId);
  const task = TASK_LABEL[line.taskType];
  const quality = QUALITY_LABEL[line.quality];
  const { baseline, afterBatch } = plan.stages;

  if (baseline - afterBatch < 0.005) {
    return `${current.name} is already the cheapest option we found for ${task} at "${quality}", and caching or batch would not lower the bill.`;
  }
  const parts: string[] = [];
  if (target.id !== current.id) {
    parts.push(
      `${target.name} is rated "${target.tiers[line.taskType]}" for ${task} in our benchmark-backed tiers, which meets "${quality}"`,
    );
  } else {
    parts.push(`Keep ${current.name} (no cheaper model meets "${quality}" for ${task})`);
  }
  if (plan.routerModelId) {
    const router = getModel(plan.routerModelId);
    parts.push(`send the easiest ${Math.round(plan.routingShare * 100)}% of requests to ${router.name}`);
  }
  const levers: string[] = [];
  if (plan.contributions.caching > 0.005) levers.push("cache the repeated prefix");
  if (plan.contributions.batch > 0.005) levers.push("move deferrable traffic to batch");
  if (levers.length) parts.push(levers.join(" and "));
  return `${parts.join("; ")}: ${pct(baseline - afterBatch, baseline)}% lower monthly cost.`;
}

function tradeOff(model: Model, line: WorkloadLine, isCurrent: boolean, cheapest: number, cost: number): string {
  const notes: string[] = [];
  if (isCurrent) notes.push("Your current model, so no migration work");
  const tier = model.tiers[line.taskType];
  if (tier === "frontier") notes.push("top benchmark group for this task");
  if (tier === "strong") notes.push("close to frontier on public benchmarks, small quality risk");
  if (tier === "basic") notes.push("fine for simple requests; test on your own hard cases first");
  if (model.pricing.cacheReadPerM === null) notes.push("no prompt caching");
  if (model.pricing.batchInputPerM === null) notes.push("no batch API");
  if (cost > cheapest * 1.01) notes.push(`${(cost / cheapest).toFixed(1)}x the cheapest option`);
  const text = notes.join("; ");
  return text.charAt(0).toUpperCase() + text.slice(1) + ".";
}

/** Top three cheapest eligible models, each priced with caching and batch applied. */
export function alternatives(line: WorkloadLine): Alternative[] {
  const ranked = eligibleModels(line)
    .map((m) => ({ model: m, cost: bestSingleModelCost(line, m.id) }))
    .sort((a, b) => a.cost - b.cost)
    .slice(0, 3);
  const cheapest = ranked[0]?.cost ?? 0;
  return ranked.map(({ model, cost }) => {
    const isCurrent = model.id === line.modelId;
    return {
      modelId: model.id,
      modelName: model.name,
      monthlyCost: cost,
      tier: model.tiers[line.taskType],
      isCurrent,
      tradeOff: tradeOff(model, line, isCurrent, cheapest, cost),
    };
  });
}

export function verdictFor(current: number, savings: number): Verdict {
  if (savings > HIGH_SAVINGS_USD) return "high";
  if (savings < LOW_SAVINGS_USD || savings < current * EFFICIENT_SHARE) return "low";
  return "medium";
}

export function buildReport(lines: readonly WorkloadLine[]): Report {
  const lineReports: LineReport[] = lines.map((line) => {
    const plan = planLine(line);
    return {
      lineId: line.id,
      label: line.label,
      currentModelId: line.modelId,
      plan,
      optimisedCost: plan.stages.afterBatch,
      savings: plan.stages.baseline - plan.stages.afterBatch,
      reason: explain(line, plan),
      alternatives: alternatives(line),
    };
  });

  const sum = (f: (l: LineReport) => number) => lineReports.reduce((s, l) => s + f(l), 0);
  const currentMonthly = sum((l) => l.plan.stages.baseline);
  const optimisedMonthly = sum((l) => l.optimisedCost);
  const monthlySavings = currentMonthly - optimisedMonthly;
  const contributions = Object.fromEntries(
    LEVERS.map((lever) => [lever, sum((l) => l.plan.contributions[lever])]),
  ) as Record<Lever, number>;

  return {
    lines: lineReports,
    currentMonthly,
    optimisedMonthly,
    monthlySavings,
    annualSavings: monthlySavings * 12,
    meterlineExtraMonthly: contributions.meterline,
    contributions,
    verdict: verdictFor(currentMonthly, monthlySavings),
  };
}
