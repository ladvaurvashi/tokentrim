import type { SupabaseClient } from "@supabase/supabase-js";
import { getDb } from "@/lib/db/supabase";
import { MemoryCounterStore, type CounterStore } from "./store";

/**
 * Counter store backed by Postgres. `counter_add` (see supabase/migrations) does
 * the add in one INSERT .. ON CONFLICT statement, so it is atomic across every
 * serverless instance. Errors are thrown, never swallowed: callers fail closed.
 */
export class SupabaseCounterStore implements CounterStore {
  constructor(private readonly db: Pick<SupabaseClient, "rpc">) {}

  async add(key: string, amount: number, ttlSeconds: number): Promise<number> {
    const { data, error } = await this.db.rpc("counter_add", {
      p_key: key,
      p_amount: Math.round(amount),
      p_ttl_seconds: Math.ceil(ttlSeconds),
    });
    if (error) throw new Error(`counter_add failed: ${error.message}`);
    const total = Number(data);
    if (!Number.isFinite(total)) throw new Error("counter_add returned no total");
    return total;
  }
}

let store: CounterStore | undefined;

/**
 * The shared store when the database is configured. Otherwise an in-memory one,
 * which is only correct on a single server: fine for local development, and
 * logged loudly if it ever runs in production.
 */
export function getCounterStore(): CounterStore {
  if (store) return store;
  const db = getDb();
  if (db) {
    store = new SupabaseCounterStore(db);
  } else {
    if (process.env.NODE_ENV === "production") {
      console.error(JSON.stringify({ event: "counter_store_in_memory", note: "SUPABASE_URL / SUPABASE_SECRET_KEY not set; limits are per instance" }));
    }
    store = new MemoryCounterStore();
  }
  return store;
}
