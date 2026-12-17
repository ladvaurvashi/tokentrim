import { z } from "zod";
import { INTAKE_LIMITS, SpendCap, dailyCapUsd, rateLimit } from "@/lib/guard/limits";
import { MemoryCounterStore } from "@/lib/guard/store";
import {
  DEFAULT_INTAKE_MODEL,
  createAnthropicIntake,
  intakeCost,
  intakeWorstCaseUsd,
} from "@/lib/intake/anthropic";
import { runIntake } from "@/lib/intake/run";
import { failure, type IntakeResponse } from "@/lib/intake/types";

// TODO(day 4): swap MemoryCounterStore for the shared Postgres store so limits
// hold across serverless instances. See ARCHITECTURE.md.
const store = new MemoryCounterStore();
const spendCap = new SpendCap(store, dailyCapUsd(process.env.LLM_DAILY_BUDGET_USD));

const modelId = process.env.INTAKE_MODEL ?? DEFAULT_INTAKE_MODEL;
const apiKey = process.env.ANTHROPIC_API_KEY;
const enabled = process.env.INTAKE_ENABLED !== "false" && !!apiKey;
const llm = enabled ? createAnthropicIntake(apiKey as string, modelId) : null;

const BodySchema = z.object({ description: z.string() });

function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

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
  const minute = await rateLimit(store, `intake:m:${ip}`, INTAKE_LIMITS.perMinute, 60);
  const day = await rateLimit(store, `intake:d:${ip}`, INTAKE_LIMITS.perDay, 86_400);
  if (!minute.allowed || !day.allowed) {
    const retry = !minute.allowed ? minute.retryAfterSeconds : day.retryAfterSeconds;
    return json(failure("rate_limited"), 429, { "Retry-After": String(retry) });
  }

  const result = await runIntake(description, {
    llm,
    spendCap,
    worstCaseUsd: llm ? intakeWorstCaseUsd(modelId) : 0,
    costOf: (usage) => intakeCost(modelId, usage),
  });

  return json(result, result.ok ? 200 : (STATUS[result.reason] ?? 500));
}
