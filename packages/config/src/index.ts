import { z } from "zod";

export type RuntimeEnvironment = Record<string, string | undefined>;

export const REDACTED_LOG_VALUE = "[Redacted]";
export const SENSITIVE_LOG_PATHS = [
  "authorization",
  "cookie",
  "token",
  "shareToken",
  "guestSessionToken",
  "magicLinkToken",
  "bookingConfirmationCode",
  "paymentData",
  "latitude",
  "longitude",
  "prompt",
  "output",
  "response",
  "*.token",
  "*.shareToken",
  "*.guestSessionToken",
  "*.magicLinkToken",
  "*.bookingConfirmationCode",
  "*.paymentData",
  "*.latitude",
  "*.longitude",
  "*.prompt",
  "*.output",
  "*.response",
  "req.headers.authorization",
  "req.headers.cookie",
  "req.headers['x-share-token']",
  "req.query.token",
  "req.query.shareToken",
  "req.body.token",
  "req.body.shareToken",
  "req.body.guestSessionToken",
  "req.body.magicLinkToken",
  "req.body.bookingConfirmationCode",
  "req.body.paymentData",
  "req.body.latitude",
  "req.body.longitude",
  "req.body.prompt",
  "req.body.output",
  "req.body.response",
] as const;

const sensitiveTelemetryKey =
  /authorization|cookie|token|secret|confirmation|payment|latitude|longitude|prompt|output|response/i;

const sensitiveQueryParameter =
  /([?&](?:access_token|auth(?:orization)?|code|confirmation(?:Code)?|guestSessionToken|magicLinkToken|shareToken|token)=)[^&#\s]*/gi;
const sensitiveMessageValue =
  /\b((?:access[ _-]?)?token|authorization|booking confirmation code|confirmation code|cookie|guest session token|magic link token|password|payment data|secret|share token)\s*[:=]\s*[^\s,;]+/gi;

function collectSensitiveStringValues(
  value: unknown,
  values = new Set<string>(),
  seen = new WeakSet<object>(),
): Set<string> {
  if (!value || typeof value !== "object" || seen.has(value)) {
    return values;
  }
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      collectSensitiveStringValues(item, values, seen);
    }
    return values;
  }
  for (const [key, item] of Object.entries(value)) {
    if (sensitiveTelemetryKey.test(key) && typeof item === "string" && item.length >= 4) {
      values.add(item);
    } else {
      collectSensitiveStringValues(item, values, seen);
    }
  }
  return values;
}

function scrubSensitiveString(value: string, sensitiveValues: ReadonlySet<string>): string {
  let scrubbed = value
    .replace(sensitiveQueryParameter, `$1${REDACTED_LOG_VALUE}`)
    .replace(sensitiveMessageValue, `$1=${REDACTED_LOG_VALUE}`);
  for (const sensitiveValue of sensitiveValues) {
    scrubbed = scrubbed.replaceAll(sensitiveValue, REDACTED_LOG_VALUE);
  }
  return scrubbed;
}

export function scrubSensitiveTelemetry(
  value: unknown,
  seen = new WeakSet<object>(),
  sensitiveValues: ReadonlySet<string> = collectSensitiveStringValues(value),
): unknown {
  if (typeof value === "string") {
    return scrubSensitiveString(value, sensitiveValues);
  }
  if (!value || typeof value !== "object") {
    return value;
  }
  if (seen.has(value)) {
    return undefined;
  }
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => scrubSensitiveTelemetry(item, seen, sensitiveValues));
  }

  if (value instanceof Error) {
    return {
      message: scrubSensitiveString(value.message, sensitiveValues),
      name: value.name,
      stack: value.stack ? scrubSensitiveString(value.stack, sensitiveValues) : undefined,
    };
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      sensitiveTelemetryKey.test(key)
        ? REDACTED_LOG_VALUE
        : scrubSensitiveTelemetry(item, seen, sensitiveValues),
    ]),
  );
}

const optionalString = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().min(1).optional(),
);
const optionalUrl = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.url().optional(),
);
const booleanFromEnvironment = z
  .enum(["true", "false"])
  .default("false")
  .transform((value) => value === "true");
const logLevel = z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]);
const positiveInteger = z.coerce.number().int().positive();
const readinessTimeout = positiveInteger.max(10_000).default(1_000);
const databaseUrl = z
  .string()
  .min(1)
  .superRefine((value, context) => {
    try {
      const protocol = new URL(value).protocol;
      if (protocol !== "postgresql:" && protocol !== "postgres:") {
        context.addIssue({ code: "custom", message: "must use the PostgreSQL protocol" });
      }
    } catch {
      context.addIssue({ code: "custom", message: "must be a valid PostgreSQL URL" });
    }
  });
const optionalMoney = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z
    .string()
    .regex(/^\d+(?:\.\d{1,2})?$/, "must be a non-negative decimal amount")
    .optional(),
);

function normalizeCorsOrigin(origin: string): string {
  const parsed = new URL(origin);
  if (
    (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
    parsed.username ||
    parsed.password ||
    parsed.pathname !== "/" ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error("invalid origin");
  }
  return parsed.origin;
}

function normalizeCorsOrigins(value: string | undefined): string[] {
  return [
    ...new Set(
      (value?.split(",") ?? [])
        .map((origin) => origin.trim())
        .filter(Boolean)
        .map(normalizeCorsOrigin),
    ),
  ];
}

const commonServerEnvironment = {
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: logLevel.default("info"),
  SENTRY_DSN: optionalUrl,
  SENTRY_ENVIRONMENT: optionalString,
} as const;

const featureEnvironment = {
  ENABLE_AMBLA_COMPLEX: booleanFromEnvironment,
  ENABLE_SMART_STOP_ENRICHMENT: booleanFromEnvironment,
  ENABLE_WEATHER_ENRICHMENT: booleanFromEnvironment,
  ENABLE_FUEL_PRICE_ENRICHMENT: booleanFromEnvironment,
  ENABLE_PROGRESSIVE_IDENTITY: booleanFromEnvironment,
  GUEST_AI_ALLOWANCE: positiveInteger.max(100).default(2),
} as const;

const percentThreshold = z.coerce.number().int().min(1).max(100);
const deploymentEnvironment = z.enum(["development", "test", "staging", "production"]);

const providerEnvironment = {
  GOOGLE_CLIENT_ID: optionalString,
  GOOGLE_CLIENT_SECRET: optionalString,
  GOOGLE_MAPS_SERVER_KEY: optionalString,
  OPENROUTER_API_KEY: optionalString,
  OPENROUTER_APPROVED_PROVIDERS: optionalString,
  MONTHLY_PROVIDER_BUDGET_USD: optionalMoney,
  AMBLA_DEPLOYMENT_ENVIRONMENT: deploymentEnvironment.optional(),
  PROVIDER_ALERT_PERCENT: percentThreshold.default(70),
  PROVIDER_REVIEW_PERCENT: percentThreshold.default(85),
  PROVIDER_DEGRADE_PERCENT: percentThreshold.default(95),
  PROVIDER_BLOCK_PERCENT: percentThreshold.default(100),
} as const;

const emailEnvironment = {
  MAGIC_LINK_EMAIL_FROM: optionalString,
  RESEND_API_KEY: optionalString,
} as const;

const apiEnvironmentSchema = z
  .object({
    ...commonServerEnvironment,
    ...featureEnvironment,
    ...providerEnvironment,
    ...emailEnvironment,
    DATABASE_URL: databaseUrl,
    HOST: z.string().min(1).default("0.0.0.0"),
    PORT: positiveInteger.max(65_535).default(3001),
    AUTH_SECRET: optionalString,
    API_PUBLIC_URL: optionalUrl,
    WEB_APP_URL: optionalUrl,
    CORS_ORIGINS: optionalString,
    DB_READINESS_TIMEOUT_MS: readinessTimeout,
    ENABLE_REALTIME: z
      .enum(["true", "false"])
      .default("true")
      .transform((value) => value === "true"),
    MAX_WEBSOCKETS_PER_USER: positiveInteger.max(20).default(5),
    API_REPLICA_COUNT: positiveInteger.max(1).default(1),
    RATE_LIMIT_PUBLIC_PER_MINUTE: positiveInteger.max(10_000).default(60),
    RATE_LIMIT_AUTHENTICATED_PER_MINUTE: positiveInteger.max(10_000).default(300),
    TRUSTED_PROXY_CIDRS: optionalString,
    LOG_RETENTION_DAYS: positiveInteger.max(365).default(30),
  })
  .superRefine((environment, context) => {
    const hasGoogleClientId = Boolean(environment.GOOGLE_CLIENT_ID);
    const hasGoogleClientSecret = Boolean(environment.GOOGLE_CLIENT_SECRET);
    if (hasGoogleClientId !== hasGoogleClientSecret) {
      context.addIssue({
        code: "custom",
        message: "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be configured together",
        path: [hasGoogleClientId ? "GOOGLE_CLIENT_SECRET" : "GOOGLE_CLIENT_ID"],
      });
    }

    if (environment.NODE_ENV === "production" && !environment.AUTH_SECRET) {
      context.addIssue({
        code: "custom",
        message: "must be set in production",
        path: ["AUTH_SECRET"],
      });
    }

    if (environment.NODE_ENV === "production") {
      for (const variable of ["MAGIC_LINK_EMAIL_FROM", "RESEND_API_KEY"] as const) {
        if (!environment[variable]) {
          context.addIssue({
            code: "custom",
            message: "must be set in production",
            path: [variable],
          });
        }
      }
    }

    const corsOrigins = environment.CORS_ORIGINS?.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean);
    if (environment.NODE_ENV === "production" && !corsOrigins?.length) {
      context.addIssue({
        code: "custom",
        message: "must contain at least one origin in production",
        path: ["CORS_ORIGINS"],
      });
    }
    if (environment.NODE_ENV === "production" && !environment.TRUSTED_PROXY_CIDRS) {
      context.addIssue({
        code: "custom",
        message: "must declare the immediate trusted proxy CIDR(s) in production",
        path: ["TRUSTED_PROXY_CIDRS"],
      });
    }
    for (const origin of corsOrigins ?? []) {
      try {
        normalizeCorsOrigin(origin);
      } catch {
        context.addIssue({
          code: "custom",
          message: "must contain only HTTP(S) origins",
          path: ["CORS_ORIGINS"],
        });
        break;
      }
    }
  });

const workerEnvironmentSchema = z.object({
  ...commonServerEnvironment,
  ...featureEnvironment,
  ...providerEnvironment,
  DATABASE_URL: databaseUrl,
  DB_READINESS_TIMEOUT_MS: readinessTimeout,
  HOST: z.string().min(1).default("0.0.0.0"),
  WORKER_HEALTH_PORT: positiveInteger.max(65_535).default(3002),
  WORKER_CONCURRENCY: positiveInteger.max(32).default(2),
});

const webEnvironmentSchema = z.object({
  NEXT_PUBLIC_API_URL: z.url().transform((value) => new URL(value).toString()),
  NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY: optionalString,
  NEXT_PUBLIC_SENTRY_DSN: optionalUrl,
});

export class ConfigValidationError extends Error {
  public readonly variables: readonly string[];

  public constructor(variables: readonly string[]) {
    super(`Invalid runtime configuration: ${variables.join(", ")}. Check .env.example.`);
    this.name = "ConfigValidationError";
    this.variables = variables;
  }
}

function parseEnvironment<T>(schema: z.ZodType<T>, environment: RuntimeEnvironment): T {
  const result = schema.safeParse(environment);
  if (result.success) {
    return result.data;
  }

  const variables = [
    ...new Set(
      result.error.issues.map((issue) =>
        issue.path.length > 0 ? String(issue.path[0]) : "environment",
      ),
    ),
  ].sort();
  throw new ConfigValidationError(variables);
}

function parseApprovedProviders(value: string | undefined): readonly string[] {
  const providers = (value?.split(",") ?? ["DeepSeek"])
    .map((provider) => provider.trim())
    .filter(Boolean);
  return providers.length > 0 ? providers : ["DeepSeek"];
}

function resolveDeploymentEnvironment(
  explicit: "development" | "production" | "staging" | "test" | undefined,
  nodeEnv: "development" | "production" | "test",
): "development" | "production" | "staging" | "test" {
  return explicit ?? nodeEnv;
}

const DEVELOPMENT_AUTH_SECRET = "ambla-development-auth-secret-not-for-production";

export interface ApiConfig {
  readonly apiPublicUrl: string;
  readonly authDevMailbox: boolean;
  readonly authSecret: string | undefined;
  readonly corsOrigins: readonly string[];
  readonly databaseReadinessTimeoutMs: number;
  readonly databaseUrl: string;
  readonly enableAmblaComplex: boolean;
  readonly enableFuelPriceEnrichment: boolean;
  readonly enableRealtime: boolean;
  readonly enableProgressiveIdentity: boolean;
  readonly enableSmartStopEnrichment: boolean;
  readonly enableWeatherEnrichment: boolean;
  readonly googleClientId: string | undefined;
  readonly googleClientSecret: string | undefined;
  readonly googleMapsServerKey: string | undefined;
  readonly guestAiAllowance: number;
  readonly host: string;
  readonly logLevel: z.infer<typeof logLevel>;
  readonly logRetentionDays: number;
  readonly magicLinkEmailFrom: string | undefined;
  readonly maxWebSocketsPerUser: number;
  readonly monthlyProviderBudgetUsd: string | undefined;
  readonly nodeEnv: "development" | "test" | "production";
  readonly deploymentEnvironment: "development" | "test" | "staging" | "production";
  readonly openRouterApiKey: string | undefined;
  readonly openRouterApprovedProviders: readonly string[];
  readonly providerAlertPercent: number;
  readonly providerBlockPercent: number;
  readonly providerDegradePercent: number;
  readonly providerReviewPercent: number;
  readonly resendApiKey: string | undefined;
  readonly port: number;
  readonly publicApiRateLimitPerMinute: number;
  readonly rateLimitReplicaCount: number;
  readonly authenticatedApiRateLimitPerMinute: number;
  readonly sentryDsn: string | undefined;
  readonly sentryEnvironment: string | undefined;
  readonly trustedProxyCidrs: readonly string[];
  readonly webAppUrl: string | undefined;
}

export function parseApiConfig(environment: RuntimeEnvironment): ApiConfig {
  const parsed = parseEnvironment(apiEnvironmentSchema, environment) as z.infer<
    typeof apiEnvironmentSchema
  >;
  const corsOrigins = normalizeCorsOrigins(parsed.CORS_ORIGINS);
  const authSecret =
    parsed.AUTH_SECRET ?? (parsed.NODE_ENV === "production" ? undefined : DEVELOPMENT_AUTH_SECRET);
  return {
    apiPublicUrl: parsed.API_PUBLIC_URL ?? `http://localhost:${String(parsed.PORT)}`,
    authDevMailbox: parsed.NODE_ENV !== "production",
    authSecret,
    corsOrigins,
    databaseReadinessTimeoutMs: parsed.DB_READINESS_TIMEOUT_MS,
    databaseUrl: parsed.DATABASE_URL,
    enableAmblaComplex: parsed.ENABLE_AMBLA_COMPLEX,
    enableFuelPriceEnrichment: parsed.ENABLE_FUEL_PRICE_ENRICHMENT,
    enableRealtime: parsed.ENABLE_REALTIME,
    enableProgressiveIdentity: parsed.ENABLE_PROGRESSIVE_IDENTITY,
    enableSmartStopEnrichment: parsed.ENABLE_SMART_STOP_ENRICHMENT,
    enableWeatherEnrichment: parsed.ENABLE_WEATHER_ENRICHMENT,
    googleClientId: parsed.GOOGLE_CLIENT_ID,
    googleClientSecret: parsed.GOOGLE_CLIENT_SECRET,
    googleMapsServerKey: parsed.GOOGLE_MAPS_SERVER_KEY,
    guestAiAllowance: parsed.GUEST_AI_ALLOWANCE,
    host: parsed.HOST,
    logLevel: parsed.LOG_LEVEL,
    logRetentionDays: parsed.LOG_RETENTION_DAYS,
    magicLinkEmailFrom: parsed.MAGIC_LINK_EMAIL_FROM,
    maxWebSocketsPerUser: parsed.MAX_WEBSOCKETS_PER_USER,
    monthlyProviderBudgetUsd: parsed.MONTHLY_PROVIDER_BUDGET_USD,
    nodeEnv: parsed.NODE_ENV,
    deploymentEnvironment: resolveDeploymentEnvironment(
      parsed.AMBLA_DEPLOYMENT_ENVIRONMENT,
      parsed.NODE_ENV,
    ),
    openRouterApiKey: parsed.OPENROUTER_API_KEY,
    openRouterApprovedProviders: parseApprovedProviders(parsed.OPENROUTER_APPROVED_PROVIDERS),
    providerAlertPercent: parsed.PROVIDER_ALERT_PERCENT,
    providerBlockPercent: parsed.PROVIDER_BLOCK_PERCENT,
    providerDegradePercent: parsed.PROVIDER_DEGRADE_PERCENT,
    providerReviewPercent: parsed.PROVIDER_REVIEW_PERCENT,
    resendApiKey: parsed.RESEND_API_KEY,
    port: parsed.PORT,
    publicApiRateLimitPerMinute: parsed.RATE_LIMIT_PUBLIC_PER_MINUTE,
    rateLimitReplicaCount: parsed.API_REPLICA_COUNT,
    authenticatedApiRateLimitPerMinute: parsed.RATE_LIMIT_AUTHENTICATED_PER_MINUTE,
    sentryDsn: parsed.SENTRY_DSN,
    sentryEnvironment: parsed.SENTRY_ENVIRONMENT,
    trustedProxyCidrs: (parsed.TRUSTED_PROXY_CIDRS?.split(",") ?? [])
      .map((cidr) => cidr.trim())
      .filter(Boolean),
    webAppUrl: parsed.WEB_APP_URL ?? corsOrigins[0],
  };
}

export interface WorkerConfig {
  readonly databaseReadinessTimeoutMs: number;
  readonly databaseUrl: string;
  readonly enableAmblaComplex: boolean;
  readonly enableFuelPriceEnrichment: boolean;
  readonly enableSmartStopEnrichment: boolean;
  readonly enableWeatherEnrichment: boolean;
  readonly googleMapsServerKey: string | undefined;
  readonly host: string;
  readonly logLevel: z.infer<typeof logLevel>;
  readonly monthlyProviderBudgetUsd: string | undefined;
  readonly nodeEnv: "development" | "test" | "production";
  readonly deploymentEnvironment: "development" | "test" | "staging" | "production";
  readonly openRouterApiKey: string | undefined;
  readonly openRouterApprovedProviders: readonly string[];
  readonly port: number;
  readonly providerAlertPercent: number;
  readonly providerBlockPercent: number;
  readonly providerDegradePercent: number;
  readonly providerReviewPercent: number;
  readonly sentryDsn: string | undefined;
  readonly sentryEnvironment: string | undefined;
  readonly workerConcurrency: number;
}

export function parseWorkerConfig(environment: RuntimeEnvironment): WorkerConfig {
  const parsed = parseEnvironment(workerEnvironmentSchema, environment);
  return {
    databaseReadinessTimeoutMs: parsed.DB_READINESS_TIMEOUT_MS,
    databaseUrl: parsed.DATABASE_URL,
    enableAmblaComplex: parsed.ENABLE_AMBLA_COMPLEX,
    enableFuelPriceEnrichment: parsed.ENABLE_FUEL_PRICE_ENRICHMENT,
    enableSmartStopEnrichment: parsed.ENABLE_SMART_STOP_ENRICHMENT,
    enableWeatherEnrichment: parsed.ENABLE_WEATHER_ENRICHMENT,
    googleMapsServerKey: parsed.GOOGLE_MAPS_SERVER_KEY,
    host: parsed.HOST,
    logLevel: parsed.LOG_LEVEL,
    monthlyProviderBudgetUsd: parsed.MONTHLY_PROVIDER_BUDGET_USD,
    nodeEnv: parsed.NODE_ENV,
    deploymentEnvironment: resolveDeploymentEnvironment(
      parsed.AMBLA_DEPLOYMENT_ENVIRONMENT,
      parsed.NODE_ENV,
    ),
    openRouterApiKey: parsed.OPENROUTER_API_KEY,
    openRouterApprovedProviders: parseApprovedProviders(parsed.OPENROUTER_APPROVED_PROVIDERS),
    port: parsed.WORKER_HEALTH_PORT,
    providerAlertPercent: parsed.PROVIDER_ALERT_PERCENT,
    providerBlockPercent: parsed.PROVIDER_BLOCK_PERCENT,
    providerDegradePercent: parsed.PROVIDER_DEGRADE_PERCENT,
    providerReviewPercent: parsed.PROVIDER_REVIEW_PERCENT,
    sentryDsn: parsed.SENTRY_DSN,
    sentryEnvironment: parsed.SENTRY_ENVIRONMENT,
    workerConcurrency: parsed.WORKER_CONCURRENCY,
  };
}

export interface WebConfig {
  readonly apiUrl: string;
  readonly googleMapsBrowserKey: string | undefined;
  readonly sentryDsn: string | undefined;
}

export function parseWebConfig(environment: RuntimeEnvironment): WebConfig {
  const parsed = parseEnvironment(webEnvironmentSchema, environment);
  return {
    apiUrl: parsed.NEXT_PUBLIC_API_URL,
    googleMapsBrowserKey: parsed.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY,
    sentryDsn: parsed.NEXT_PUBLIC_SENTRY_DSN,
  };
}
