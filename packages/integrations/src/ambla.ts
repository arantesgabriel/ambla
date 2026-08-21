import { PrivacyPolicyError, ProviderUnavailableError } from "./errors.js";
import { fetchProviderJson } from "./http.js";

export const DEFAULT_AMBLA_MODEL = "deepseek/deepseek-v4-flash";
export const ESCALATION_AMBLA_MODEL = "deepseek/deepseek-v4-pro";
// Provider slugs are vetted against OpenRouter's public ZDR endpoint directory.
// Fallback is permitted only inside this explicit set.
export const APPROVED_OPENROUTER_PROVIDERS = ["novita", "deepinfra"] as const;
export const OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions";
export const AMBLA_DEADLINE_MS = 20_000;

function normalizedProvider(value: string): string {
  return value
    .split("/")[0]!
    .toLowerCase()
    .replaceAll(/[^a-z0-9]/g, "");
}

export interface AmblaPrivacyPolicy {
  readonly dataCollection: "deny";
  readonly promptLogging: false;
  readonly zdr: true;
}

export const REQUIRED_AMBLA_PRIVACY: AmblaPrivacyPolicy = {
  dataCollection: "deny",
  promptLogging: false,
  zdr: true,
};

export interface AmblaCompletionRequest {
  readonly capability: "answer" | "insight" | "suggestion" | "build" | "review" | "proposal";
  readonly instructions: string;
  readonly schemaName: string;
}

export interface AmblaUsageTelemetry {
  readonly capability: AmblaCompletionRequest["capability"];
  readonly errorCategory?: string;
  readonly inputTokens?: number;
  readonly latencyMs: number;
  readonly model: string;
  readonly outputTokens?: number;
  readonly provider: string;
  readonly structuredOutputValid?: boolean;
}

export interface AmblaCompletion {
  readonly output: unknown;
  readonly telemetry: AmblaUsageTelemetry;
}

export interface AmblaModelProvider {
  complete(request: AmblaCompletionRequest): Promise<AmblaCompletion>;
}

interface OpenRouterChatResponse {
  readonly choices?: Array<{
    readonly message?: { readonly content?: string };
  }>;
  readonly model?: string;
  readonly provider?: string;
  readonly usage?: { readonly completion_tokens?: number; readonly prompt_tokens?: number };
}

export function assertAmblaPrivacy(policy: {
  approvedProviders: readonly string[];
  apiKey?: string;
  privacy?: Partial<AmblaPrivacyPolicy> & {
    dataCollection?: string;
    promptLogging?: boolean;
    zdr?: boolean;
  };
}): void {
  if (!policy.apiKey) {
    throw new PrivacyPolicyError();
  }
  if (policy.approvedProviders.length === 0) {
    throw new PrivacyPolicyError("Ambla has no approved private providers.");
  }
  const privacy = policy.privacy ?? REQUIRED_AMBLA_PRIVACY;
  if (
    privacy.zdr !== true ||
    privacy.dataCollection !== "deny" ||
    privacy.promptLogging !== false
  ) {
    throw new PrivacyPolicyError();
  }
}

export function createOpenRouterAmblaAdapter(options: {
  apiKey?: string;
  approvedProviders?: readonly string[];
  clock?: { now(): Date };
  fetchJson?: typeof fetchProviderJson;
  model?: string;
  privacy?: AmblaPrivacyPolicy;
}): AmblaModelProvider {
  const approvedProviders = options.approvedProviders ?? APPROVED_OPENROUTER_PROVIDERS;
  const privacy = options.privacy ?? REQUIRED_AMBLA_PRIVACY;
  const model = options.model ?? DEFAULT_AMBLA_MODEL;
  const fetchJson = options.fetchJson ?? fetchProviderJson;
  const clock = options.clock ?? { now: () => new Date() };

  return {
    async complete(request) {
      assertAmblaPrivacy({
        approvedProviders,
        privacy,
        ...(options.apiKey === undefined ? {} : { apiKey: options.apiKey }),
      });
      const started = clock.now();
      const payload = await fetchJson<OpenRouterChatResponse>({
        body: {
          messages: [
            {
              content: `Return only JSON for schema ${request.schemaName}. ${request.instructions}`,
              role: "user",
            },
          ],
          model,
          provider: {
            allow_fallbacks: true,
            data_collection: privacy.dataCollection,
            only: [...approvedProviders],
            require_parameters: true,
            zdr: privacy.zdr,
          },
          response_format: { type: "json_object" },
        },
        capability: "Ambla",
        headers: {
          authorization: `Bearer ${options.apiKey}`,
        },
        timeoutMs: AMBLA_DEADLINE_MS,
        url: OPENROUTER_CHAT_URL,
      });
      const latencyMs = Math.max(0, clock.now().getTime() - started.getTime());
      const provider = payload.provider ?? approvedProviders[0];
      if (
        !provider ||
        !approvedProviders.some(
          (approved) => normalizedProvider(approved) === normalizedProvider(provider),
        )
      ) {
        throw new PrivacyPolicyError();
      }
      const content = payload.choices?.[0]?.message?.content;
      let output: unknown;
      try {
        output = content ? (JSON.parse(content) as unknown) : undefined;
      } catch {
        throw new ProviderUnavailableError("Ambla", "Ambla returned a result that cannot be used.");
      }
      return {
        output,
        telemetry: {
          capability: request.capability,
          latencyMs,
          model: payload.model ?? model,
          provider,
          ...(payload.usage?.prompt_tokens === undefined
            ? {}
            : { inputTokens: payload.usage.prompt_tokens }),
          ...(payload.usage?.completion_tokens === undefined
            ? {}
            : { outputTokens: payload.usage.completion_tokens }),
        },
      };
    },
  };
}

export function createFixtureAmblaAdapter(
  output: unknown,
  extras: { latencyMs?: number; model?: string; provider?: string } = {},
): AmblaModelProvider {
  return {
    async complete(request) {
      return {
        output,
        telemetry: {
          capability: request.capability,
          latencyMs: extras.latencyMs ?? 12,
          model: extras.model ?? DEFAULT_AMBLA_MODEL,
          provider: extras.provider ?? "DeepSeek",
          inputTokens: 40,
          outputTokens: 20,
        },
      };
    },
  };
}
