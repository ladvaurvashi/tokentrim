import { MODELS, getModel } from "@/lib/domain/catalog";
import type { Model, Tier, WorkloadLine } from "@/lib/domain/types";
import { METERLINE_DISCOUNT, ROUTING_EASY_SHARE, tierMeets } from "./assumptions";
import { canBatch, canCache, planCost, type Segment } from "./segment";

/**
 * The lever pipeline. Levers are applied in a fixed order and each stage is
 * priced from scratch, so a lever's contribution is the *marginal* saving over
 * the previous stage. Contributions therefore always sum exactly to
 * baseline - final; no saving can be counted twice.
 *
 *   1. Downgrade  - decides which model serves the line. Goes first because every
 *                   later lever's price depends on the model.
 *   2. Routing    - moves the "easy" share to a cheaper model of the same provider.
 *                   Also changes which model serves which request, so it goes
 *                   before any pricing-mode lever.
 *   3. Caching    - applied to the *final* model of each segment, so we never
 *                   claim cache savings on a model we just told you to drop.
 *   4. Batch      - the deferrable share of each segment moves to batch pricing.
 *                   Where a provider doesn't stack batch with caching, the engine
 *                   keeps whichever of the two is cheaper for those requests.
 *   5. Meterline  - flat 20% off what is left. Last, because a percentage
 *                   discount on an already-optimised bill is the honest number.
 */

export const LEVERS = ["downgrade", "routing", "caching", "batch", "meterline"] as const;
export type Lever = (typeof LEVERS)[number];

export interface StageCosts {
  baseline: number;
  afterDowngrade: number;
  afterRouting: number;
  afterCaching: number;
  afterBatch: number;
  withMeterline: number;
}

export interface LinePlan {
  targetModelId: string;
  routerModelId: string | null;
  routingShare: number;
  segments: Segment[];
  stages: StageCosts;
  contributions: Record<Lever, number>;
}

const realtime = (modelId: string, share: number): Segment => ({
  modelId,
  share,
  cache: false,
  batch: false,
});

/** Monthly cost of running the whole line on one model at list price. */
export function listCost(line: WorkloadLine, modelId: string): number {
  return planCost(line, [realtime(modelId, 1)]);
}

/** Cheapest way to serve the whole line on one model using caching and batch only. */
export function bestSingleModelCost(line: WorkloadLine, modelId: string): number {
  return planCost(line, applyBatch(line, applyCaching(line, [realtime(modelId, 1)])));
}

/** Models (current one included) whose tier for this task meets the requirement. */
export function eligibleModels(line: WorkloadLine): Model[] {
  return MODELS.filter(
    (m) =>
      m.id === line.modelId ||
      (!m.legacy && tierMeets(m.tiers[line.taskType], line.quality)),
  );
}

/**
 * Stage 1. Pick the model with the lowest cost after caching and batch among
 * eligible models that are not dearer than the current one at list price.
 * Ties keep the current model: we never recommend a change for zero gain.
 */
export function chooseTarget(line: WorkloadLine): string {
  const currentList = listCost(line, line.modelId);
  let best = line.modelId;
  let bestCost = bestSingleModelCost(line, line.modelId);
  for (const m of eligibleModels(line)) {
    if (m.id === line.modelId) continue;
    if (listCost(line, m.id) > currentList) continue;
    const cost = bestSingleModelCost(line, m.id);
    if (cost < bestCost - 1e-9) {
      best = m.id;
      bestCost = cost;
    }
  }
  return best;
}

const USABLE: readonly Tier[] = ["frontier", "strong", "basic"];

/**
 * Stage 2. The router target is the cheapest current model *from the same provider*
 * that is at least "basic" for this task. Same provider because the team already
 * has that SDK, key and data agreement, so routing becomes a one-line change.
 */
export function chooseRouter(line: WorkloadLine, targetModelId: string): string | null {
  if (ROUTING_EASY_SHARE[line.taskType] === 0) return null;
  const target = getModel(targetModelId);
  const targetCost = listCost(line, targetModelId);
  let best: string | null = null;
  let bestCost = targetCost;
  for (const m of MODELS) {
    if (m.provider !== target.provider || m.legacy || m.id === targetModelId) continue;
    if (!USABLE.includes(m.tiers[line.taskType])) continue;
    const cost = listCost(line, m.id);
    if (cost < bestCost - 1e-9) {
      best = m.id;
      bestCost = cost;
    }
  }
  return best;
}

/** Stage 3. Turn caching on for every segment where it actually lowers the cost. */
export function applyCaching(line: WorkloadLine, plan: readonly Segment[]): Segment[] {
  return plan.map((s) => {
    if (!canCache(getModel(s.modelId), line, s.batch)) return s;
    const cached = { ...s, cache: true };
    return planCost(line, [cached]) < planCost(line, [s]) ? cached : s;
  });
}

/**
 * Stage 4. Split each segment into a deferrable part and a real-time part. For the
 * deferrable part, pick the cheapest legal option: batch with cache (only where the
 * provider prices that combination), batch without cache, or staying as it was.
 */
export function applyBatch(line: WorkloadLine, plan: readonly Segment[]): Segment[] {
  const b = line.batchShare;
  if (b <= 0) return [...plan];
  const out: Segment[] = [];
  for (const s of plan) {
    const model = getModel(s.modelId);
    if (!canBatch(model)) {
      out.push(s);
      continue;
    }
    const deferred = s.share * b;
    const options: Segment[] = [
      { ...s, share: deferred },
      { ...s, share: deferred, batch: true, cache: false },
    ];
    if (canCache(model, line, true)) {
      options.push({ ...s, share: deferred, batch: true, cache: true });
    }
    const best = options.reduce((a, c) => (planCost(line, [c]) < planCost(line, [a]) ? c : a));
    if (s.share - deferred > 0) out.push({ ...s, share: s.share - deferred });
    out.push(best);
  }
  return out;
}

export function planLine(line: WorkloadLine): LinePlan {
  const baselinePlan = [realtime(line.modelId, 1)];
  const baseline = planCost(line, baselinePlan);

  const targetModelId = chooseTarget(line);
  const downgradePlan = [realtime(targetModelId, 1)];
  const afterDowngrade = planCost(line, downgradePlan);

  // A router that is cheaper at list price can still lose once caching is applied
  // (e.g. the main model caches a long prefix very cheaply). Keep routing only if it
  // lowers the *final* bill.
  let routerModelId = chooseRouter(line, targetModelId);
  if (routerModelId) {
    const share = ROUTING_EASY_SHARE[line.taskType];
    const withRouting = [realtime(routerModelId, share), realtime(targetModelId, 1 - share)];
    const finalWith = planCost(line, applyBatch(line, applyCaching(line, withRouting)));
    const finalWithout = planCost(line, applyBatch(line, applyCaching(line, downgradePlan)));
    if (finalWith >= finalWithout) routerModelId = null;
  }
  const routingShare = routerModelId ? ROUTING_EASY_SHARE[line.taskType] : 0;
  const routingPlan = routerModelId
    ? [realtime(routerModelId, routingShare), realtime(targetModelId, 1 - routingShare)]
    : downgradePlan;
  const afterRouting = planCost(line, routingPlan);

  const cachingPlan = applyCaching(line, routingPlan);
  const afterCaching = planCost(line, cachingPlan);

  const batchPlan = applyBatch(line, cachingPlan);
  const afterBatch = planCost(line, batchPlan);

  const withMeterline = afterBatch * (1 - METERLINE_DISCOUNT);

  return {
    targetModelId,
    routerModelId,
    routingShare,
    segments: batchPlan,
    stages: { baseline, afterDowngrade, afterRouting, afterCaching, afterBatch, withMeterline },
    contributions: {
      downgrade: baseline - afterDowngrade,
      routing: afterDowngrade - afterRouting,
      caching: afterRouting - afterCaching,
      batch: afterCaching - afterBatch,
      meterline: afterBatch - withMeterline,
    },
  };
}
