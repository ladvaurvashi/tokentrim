import { getModel } from "@/lib/domain/catalog";
import type { Model, WorkloadLine } from "@/lib/domain/types";
import { DAYS_PER_MONTH } from "./assumptions";

/**
 * A slice of one workload line's traffic, served one specific way.
 * A line's plan is a list of segments whose shares sum to 1. Because every
 * request belongs to exactly one segment, no request can receive two
 * incompatible prices, and that is what stops levers from double-counting.
 */
export interface Segment {
  modelId: string;
  /** Share of the line's requests, 0..1. */
  share: number;
  cache: boolean;
  batch: boolean;
}

const PER_MILLION = 1_000_000;

export function prefixTokens(line: WorkloadLine): number {
  return line.inputTokens * line.cachedPrefixShare;
}

/** Can this model cache this line's prefix at all (in this mode)? */
export function canCache(model: Model, line: WorkloadLine, batch: boolean): boolean {
  const p = model.pricing;
  if (p.cacheReadPerM === null || p.cacheWritePerM === null) return false;
  if (batch && p.batchCacheReadPerM === null) return false;
  const prefix = prefixTokens(line);
  return prefix > 0 && prefix >= p.cacheMinTokens;
}

export function canBatch(model: Model): boolean {
  return model.pricing.batchInputPerM !== null && model.pricing.batchOutputPerM !== null;
}

/**
 * Cache writes per month. With one shared prefix, the cache has to be re-written
 * once per TTL window in which traffic arrives. We assume traffic is spread across
 * the whole month, so writes = min(requests, windows in a month). For low-volume
 * lines this means most requests pay the write price, which is correct: a cache
 * that expires between requests saves nothing.
 */
export function cacheWritesPerMonth(model: Model, requests: number): number {
  const windows = (DAYS_PER_MONTH * 24 * 60) / model.pricing.cacheTtlMinutes;
  return Math.min(requests, windows);
}

/** Monthly USD cost of one segment of one line. */
export function segmentCost(line: WorkloadLine, segment: Segment): number {
  const model = getModel(segment.modelId);
  const p = model.pricing;
  const requests = line.requestsPerMonth * segment.share;
  if (requests <= 0) return 0;

  if (segment.batch && !canBatch(model)) {
    throw new Error(`${model.id} has no batch pricing`);
  }
  const inputRate = segment.batch ? (p.batchInputPerM as number) : p.inputPerM;
  const outputRate = segment.batch ? (p.batchOutputPerM as number) : p.outputPerM;

  const outputCost = requests * line.outputTokens * outputRate;

  let inputCost: number;
  if (segment.cache && canCache(model, line, segment.batch)) {
    const prefix = prefixTokens(line);
    const fresh = line.inputTokens - prefix;
    const readRate = segment.batch ? (p.batchCacheReadPerM as number) : (p.cacheReadPerM as number);
    // In batch mode a cache write is billed as a normal batch input token.
    const writeRate = segment.batch ? inputRate : (p.cacheWritePerM as number);
    const writes = cacheWritesPerMonth(model, requests);
    const reads = requests - writes;
    inputCost =
      writes * prefix * writeRate + reads * prefix * readRate + requests * fresh * inputRate;
  } else {
    inputCost = requests * line.inputTokens * inputRate;
  }

  return (inputCost + outputCost) / PER_MILLION;
}

export function planCost(line: WorkloadLine, plan: readonly Segment[]): number {
  return plan.reduce((sum, s) => sum + segmentCost(line, s), 0);
}
