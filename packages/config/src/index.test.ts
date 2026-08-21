import { describe, expect, it } from "vitest";

import {
  ConfigValidationError,
  parseApiConfig,
  parseWebConfig,
  parseWorkerConfig,
} from "./index.js";

const databaseUrl = "postgresql://ambla:local-only@localhost:5432/ambla_test";

describe("runtime configuration", () => {
  it("parses API defaults and optional provider credentials without requiring them", () => {
    expect(parseApiConfig({ DATABASE_URL: databaseUrl })).toEqual(
      expect.objectContaining({
        authenticatedApiRateLimitPerMinute: 300,
        databaseUrl,
        databaseReadinessTimeoutMs: 1_000,
        host: "0.0.0.0",
        logRetentionDays: 30,
        nodeEnv: "development",
        port: 3001,
        publicApiRateLimitPerMinute: 60,
        sentryDsn: undefined,
      }),
    );
  });

  it("normalizes an explicit CORS allowlist", () => {
    const config = parseApiConfig({
      CORS_ORIGINS: "https://app.ambla.example/, http://localhost:3000 ",
      DATABASE_URL: databaseUrl,
    });

    expect(config.corsOrigins).toEqual(["https://app.ambla.example", "http://localhost:3000"]);
  });

  it("requires a non-empty valid CORS allowlist and auth secret in production", () => {
    expect(() => parseApiConfig({ DATABASE_URL: databaseUrl, NODE_ENV: "production" })).toThrow(
      /AUTH_SECRET|CORS_ORIGINS/,
    );
    expect(() =>
      parseApiConfig({
        AUTH_SECRET: "production-auth-secret-not-a-real-credential",
        DATABASE_URL: databaseUrl,
        NODE_ENV: "production",
      }),
    ).toThrow(/CORS_ORIGINS/);
    expect(() =>
      parseApiConfig({
        CORS_ORIGINS: "https://allowed.example,not-a-url",
        DATABASE_URL: databaseUrl,
        NODE_ENV: "production",
      }),
    ).toThrow(/CORS_ORIGINS/);
  });

  it("requires a transactional Magic Link sender in production", () => {
    const production = {
      AUTH_SECRET: "production-auth-secret-not-a-real-credential",
      CORS_ORIGINS: "https://app.ambla.example",
      DATABASE_URL: databaseUrl,
      NODE_ENV: "production",
    } as const;

    expect(() => parseApiConfig(production)).toThrow(/MAGIC_LINK_EMAIL_FROM|RESEND_API_KEY/);
    expect(
      parseApiConfig({
        ...production,
        MAGIC_LINK_EMAIL_FROM: "Ambla <sign-in@auth.ambla.example>",
        RESEND_API_KEY: "re_test_only_not_a_real_key",
      }),
    ).toEqual(
      expect.objectContaining({
        magicLinkEmailFrom: "Ambla <sign-in@auth.ambla.example>",
        resendApiKey: "re_test_only_not_a_real_key",
      }),
    );
  });

  it("parses worker limits and feature gates as typed values", () => {
    expect(
      parseWorkerConfig({
        DATABASE_URL: databaseUrl,
        ENABLE_AMBLA_COMPLEX: "true",
        WORKER_CONCURRENCY: "4",
      }),
    ).toEqual(
      expect.objectContaining({
        databaseUrl,
        enableAmblaComplex: true,
        host: "0.0.0.0",
        port: 3002,
        workerConcurrency: 4,
      }),
    );
  });

  it("keeps the web contract limited to public variables", () => {
    const config = parseWebConfig({ NEXT_PUBLIC_API_URL: "http://localhost:3001" });

    expect(config).toEqual({
      apiUrl: "http://localhost:3001/",
      googleMapsBrowserKey: undefined,
      sentryDsn: undefined,
    });
    expect(config).not.toHaveProperty("databaseUrl");
  });

  it("parses independent environment quotas and budget thresholds", () => {
    const config = parseApiConfig({
      AMBLA_DEPLOYMENT_ENVIRONMENT: "staging",
      DATABASE_URL: databaseUrl,
      MONTHLY_PROVIDER_BUDGET_USD: "250.00",
      OPENROUTER_APPROVED_PROVIDERS: "novita,deepinfra",
      PROVIDER_DEGRADE_PERCENT: "95",
    });
    expect(config.deploymentEnvironment).toBe("staging");
    expect(config.monthlyProviderBudgetUsd).toBe("250.00");
    expect(config.openRouterApprovedProviders).toEqual(["novita", "deepinfra"]);
    expect(config.providerAlertPercent).toBe(70);
    expect(config.providerDegradePercent).toBe(95);
    expect(config.providerBlockPercent).toBe(100);
  });

  it("fails required API configuration with variable names but never values", () => {
    const secretValue = "mysql://admin:do-not-leak@localhost/not-valid";

    expect.assertions(4);
    try {
      parseApiConfig({ DATABASE_URL: secretValue, PORT: "not-a-port" });
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigValidationError);
      expect(String(error)).toContain("DATABASE_URL");
      expect(String(error)).toContain("PORT");
      expect(String(error)).not.toContain(secretValue);
    }
  });

  it("rejects incomplete credential pairs without echoing credentials", () => {
    const clientId = "private-client-id";

    expect(() => parseApiConfig({ DATABASE_URL: databaseUrl, GOOGLE_CLIENT_ID: clientId })).toThrow(
      /GOOGLE_CLIENT_SECRET/,
    );
    try {
      parseApiConfig({ DATABASE_URL: databaseUrl, GOOGLE_CLIENT_ID: clientId });
    } catch (error) {
      expect(String(error)).not.toContain(clientId);
    }
  });
});
