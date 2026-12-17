/**
 * An atomic counter with expiry: the only primitive the rate limiter and the
 * spend cap need. `add` must be atomic (read-modify-write in one step), or two
 * concurrent requests could both slip under a limit.
 *
 * MemoryCounterStore is correct within one server process only. On serverless
 * hosting each instance has its own memory, so production swaps in a shared
 * store (Postgres via Supabase) that implements the same interface.
 */
export interface CounterStore {
  /** Atomically add `amount` to `key` and return the new total. */
  add(key: string, amount: number, ttlSeconds: number): Promise<number>;
}

export class MemoryCounterStore implements CounterStore {
  private readonly counters = new Map<string, { total: number; expiresAt: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  async add(key: string, amount: number, ttlSeconds: number): Promise<number> {
    const now = this.now();
    const existing = this.counters.get(key);
    const live = existing && existing.expiresAt > now ? existing : undefined;
    const total = (live?.total ?? 0) + amount;
    this.counters.set(key, {
      total,
      expiresAt: live?.expiresAt ?? now + ttlSeconds * 1000,
    });
    if (this.counters.size > 10_000) this.sweep(now);
    return total;
  }

  private sweep(now: number) {
    for (const [key, value] of this.counters) {
      if (value.expiresAt <= now) this.counters.delete(key);
    }
  }
}
