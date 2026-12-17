import { z } from "zod";
import { INTAKE_LIMITS, SpendCap, dailyCapUsd, rateLimit } from "@/lib/guard/limits";
import { getCounterStore } from "@/lib/guard/sharedStore";
import { intakeCost, intakeWorstCaseUsd } from "@/lib/intake/cost";
import { createIntakeLlm, readIntakeConfig } from "@/lib/intake/provider";
import { runIntake } from "@/lib/intake/run";
import { failure, type IntakeResponse } from "@/lib/intake/types";
import { clientIp } from "@/lib/site";

// Shared Postgres counters when Supabase is configured, so the rate limits and
// the $5/day cap hold across every serverless instance.
const store = getCounterStore();
const spendCap = new SpendCap(store, dailyCapUsd(process.env.LLM_DAILY_BUDGET_USD));

const config = readIntakeConfig(process.env);
const { modelId } = config;
const llm = createIntakeLlm(config);

const BodySchema = z.object({ description: z.string() });

function json(body: IntakeResponse, status: number, headers?: HeadersInit) {
  return Response.json(body, { status, headers });
}

const STATUS: Record<string, number> = {
  empty: 400,
  too_long: 413,
  rate_limited: 429,
  disabled: 503,
  budget_exhausted: 503,
  timeout: 504,
  llm_error: 502,
  invalid_output: 502,
  no_workload: 422,
};

export async function POST(request: Request) {
  // Reject oversized bodies before parsing them.
  const raw = await request.text();
  if (raw.length > INTAKE_LIMITS.maxChars * 4) return json(failure("too_long"), 413);

  let description: string;
  try {
    description = BodySchema.parse(JSON.parse(raw)).description;
  } catch {
    return json(failure("empty"), 400);
  }

  const ip = clientIp(request);
  let minute: Awaited<ReturnType<typeof rateLimit>>;
  let day: Awaited<ReturnType<typeof rateLimit>>;
  try {
    minute = await rateLimit(store, `intake:m:${ip}`, INTAKE_LIMITS.perMinute, 60);
    day = await rateLimit(store, `intake:d:${ip}`, INTAKE_LIMITS.perDay, 86_400);
  } catch (error) {
    // Fail closed: without working limits the AI intake stays off; the form still works.
    console.error(JSON.stringify({ event: "rate_limit_unavailable", message: error instanceof Error ? error.message.slice(0, 300) : String(error) }));
    return json(failure("disabled"), 503);
  }
  if (!minute.allowed || !day.allowed) {
    const retry = !minute.allowed ? minute.retryAfterSeconds : day.retryAfterSeconds;
    return json(failure("rate_limited"), 429, { "Retry-After": String(retry) });
  }

  const result = await runIntake(description, {
    llm,
    spendCap,
    worstCaseUsd: llm ? intakeWorstCaseUsd(modelId) : 0,
    costOf: (usage) => intakeCost(modelId, usage),
    logError: (event, detail) => console.error(JSON.stringify({ event, model: modelId, ...detail })),
  });
  if (!result.ok && (result.reason === "invalid_output" || result.reason === "no_workload")) {
    console.warn(JSON.stringify({ event: "intake_rejected", model: modelId, reason: result.reason }));
  }

  return json(result, result.ok ? 200 : (STATUS[result.reason] ?? 500));
}
