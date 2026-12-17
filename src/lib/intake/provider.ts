import { findModel } from "@/lib/domain/catalog";
import type { ProviderId } from "@/lib/domain/types";
import { createAnthropicIntake, DEFAULT_ANTHROPIC_MODEL } from "./anthropic";
import { createGeminiIntake, DEFAULT_GEMINI_MODEL } from "./gemini";
import type { IntakeLlm } from "./run";

export type IntakeProvider = "gemini" | "anthropic";

export interface IntakeConfig {
  provider: IntakeProvider;
  modelId: string;
  /** null when the AI intake is off (no key, or switched off). */
  apiKey: string | null;
}

type Env = Record<string, string | undefined>;

const CATALOG_PROVIDER: Record<IntakeProvider, ProviderId> = {
  gemini: "google",
  anthropic: "anthropic",
};

/**
 * Read the intake settings from the environment. Pure, so it can be tested.
 * An unknown provider or a model that isn't in the catalog fails loudly at
 * startup rather than on a visitor's request.
 */
export function readIntakeConfig(env: Env): IntakeConfig {
  const provider = (env.INTAKE_PROVIDER ?? "gemini") as IntakeProvider;
  if (provider !== "gemini" && provider !== "anthropic") {
    throw new Error(`INTAKE_PROVIDER must be "gemini" or "anthropic", got "${env.INTAKE_PROVIDER}"`);
  }
  const modelId =
    env.INTAKE_MODEL || (provider === "gemini" ? DEFAULT_GEMINI_MODEL : DEFAULT_ANTHROPIC_MODEL);
  const model = findModel(modelId);
  if (!model || model.provider !== CATALOG_PROVIDER[provider]) {
    throw new Error(`INTAKE_MODEL "${modelId}" is not a ${provider} model in the catalog`);
  }
  const key = provider === "gemini" ? env.GEMINI_API_KEY : env.ANTHROPIC_API_KEY;
  const enabled = env.INTAKE_ENABLED !== "false" && !!key;
  return { provider, modelId, apiKey: enabled ? (key as string) : null };
}

export function createIntakeLlm(config: IntakeConfig): IntakeLlm | null {
  if (!config.apiKey) return null;
  return config.provider === "gemini"
    ? createGeminiIntake(config.apiKey, config.modelId)
    : createAnthropicIntake(config.apiKey, config.modelId);
}
