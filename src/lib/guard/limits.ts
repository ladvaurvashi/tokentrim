import type { CounterStore } from "./store";

/** Fixed-window rate limit: at most `limit` hits per `windowSeconds` per key. */
export async function rateLimit(
  store: CounterStore,
  key: string,
  limit: number,
  windowSeconds: number,
  now: number = Date.now(),
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const window = Math.floor(now / 1000 / windowSeconds);
  const count = await store.add(`rl:${key}:${window}`, 1, windowSeconds);
  const windowEnd = (window + 1) * windowSeconds;
  return {
    allowed: count <= limit,
    retryAfterSeconds: Math.max(1, Math.ceil(windowEnd - now / 1000)),
  };
}

/**
 * Hard daily spend cap on the LLM key.
 *
 * Before each call we reserve the call's *worst-case* cost (max input + max
 * output at list price). If the reservation would push today's total over the
 * cap, the call is refused and the reservation undone. After the call we settle:
 * replace the reservation with the real cost from the API's usage numbers. So
 * the counter can only overshoot by in-flight worst cases that are already
 * counted, and real spend can never exceed the cap.
 *
 * Amounts are integer micro-dollars so the counter stays exact.
 */
export class SpendCap {
  constructor(
    private readonly store: CounterStore,
    private readonly capUsd: number,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private key(): string {
    return `spend:${this.now().toISOString().slice(0, 10)}`; // UTC day
  }

  async reserve(worstCaseUsd: number): Promise<{ ok: true; reservedMicros: number } | { ok: false }> {
    const micros = Math.ceil(worstCaseUsd * 1e6);
    const key = this.key();
    const total = await this.store.add(key, micros, 2 * 86_400);
    if (total > this.capUsd * 1e6) {
      await this.store.add(key, -micros, 2 * 86_400);
      return { ok: false };
    }
    return { ok: true, reservedMicros: micros };
  }

  /** Swap the reservation for the actual cost. Call even if the LLM call failed. */
  async settle(reservedMicros: number, actualUsd: number): Promise<void> {
    const actual = Math.ceil(actualUsd * 1e6);
    await this.store.add(this.key(), actual - reservedMicros, 2 * 86_400);
  }
}

/** Abuse limits for the intake endpoint. Reasoning in ARCHITECTURE.md. */
export const INTAKE_LIMITS = {
  maxChars: 2_000,
  perMinute: 5,
  perDay: 30,
  /** Hard ceiling from the brief. The env var can lower it, never raise it. */
  absoluteDailyCapUsd: 5,
  defaultDailyCapUsd: 4,
} as const;

export function dailyCapUsd(env: string | undefined): number {
  const parsed = env === undefined ? NaN : Number(env);
  const wanted = Number.isFinite(parsed) && parsed >= 0 ? parsed : INTAKE_LIMITS.defaultDailyCapUsd;
  return Math.min(wanted, INTAKE_LIMITS.absoluteDailyCapUsd);
}
