import { z } from "zod";
import { WorkloadSchema } from "@/lib/domain/schema";

export const SPEND_BANDS = ["under_1k", "1k_10k", "10k_50k", "50k_plus"] as const;
export type SpendBand = (typeof SPEND_BANDS)[number];

export const SPEND_BAND_LABELS: Record<SpendBand, string> = {
  under_1k: "Under $1k / month",
  "1k_10k": "$1k – $10k / month",
  "10k_50k": "$10k – $50k / month",
  "50k_plus": "Over $50k / month",
};

/** Why the person left their email: tells sales which follow-up they asked for. */
export const LEAD_INTENTS = ["save_report", "meterline_call", "price_alert"] as const;
export type LeadIntent = (typeof LEAD_INTENTS)[number];

/** Abuse limits for lead capture. Reasoning in ARCHITECTURE.md. */
export const LEAD_LIMITS = {
  perIpPerHour: 10,
  /** Stops the form being used to flood one inbox with report emails. */
  perEmailPerDay: 3,
  maxBodyBytes: 32_000,
} as const;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters`)
    .nullish()
    .transform((v) => (v ? v : null));

export const LeadRequestSchema = z.object({
  email: z
    .string()
    .trim()
    .max(254, "That email address is too long")
    .pipe(z.email("Enter a valid email address")),
  companyName: optionalText(120),
  role: optionalText(80),
  spendBand: z
    .enum(SPEND_BANDS)
    .nullish()
    .transform((v) => v ?? null),
  intent: z.enum(LEAD_INTENTS),
  workload: WorkloadSchema,
  /** Honeypot: hidden from people, so only bots fill it in. */
  website: z.string().max(500).optional(),
});
export type LeadRequest = z.infer<typeof LeadRequestSchema>;

/** Pre-select the band matching what the calculator already knows. */
export function spendBandFor(monthlyUsd: number): SpendBand {
  if (monthlyUsd < 1_000) return "under_1k";
  if (monthlyUsd < 10_000) return "1k_10k";
  if (monthlyUsd < 50_000) return "10k_50k";
  return "50k_plus";
}
