import { describe, expect, it, vi } from "vitest";

import {
  AMBLA_DEADLINE_MS,
  APPROVED_OPENROUTER_PROVIDERS,
  DEFAULT_AMBLA_MODEL,
  OPENROUTER_CHAT_URL,
  createFixtureAmblaAdapter,
  createOpenRouterAmblaAdapter,
} from "./ambla.js";
import { PrivacyPolicyError } from "./errors.js";

describe("OpenRouter Ambla adapter", () => {
  it("fails closed when the key, allowlist, or privacy policy cannot be enforced", async () => {
    await expect(
      createOpenRouterAmblaAdapter({}).complete({
        capability: "answer",
        instructions: "Explain Thursday.",
        schemaName: "ANSWER",
      }),
    ).rejects.toBeInstanceOf(PrivacyPolicyError);

    await expect(
      createOpenRouterAmblaAdapter({
        apiKey: "or-test-key-not-for-production",
        approvedProviders: [],
      }).complete({
        capability: "answer",
        instructions: "Explain Thursday.",
        schemaName: "ANSWER",
      }),
    ).rejects.toBeInstanceOf(PrivacyPolicyError);
  });

  it("routes only to the approved ZDR allowlist and never stores the prompt in telemetry", async () => {
    const fetchJson = vi.fn().mockResolvedValue({
      choices: [
        {
          message: {
            content: JSON.stringify({
              kind: "ANSWER",
              summary: "Thursday is lighter after lunch.",
            }),
          },
        },
      ],
      model: DEFAULT_AMBLA_MODEL,
      provider: "Novita",
      usage: { completion_tokens: 18, prompt_tokens: 90 },
    });
    const adapter = createOpenRouterAmblaAdapter({
      apiKey: "or-test-key-not-for-production",
      clock: { now: () => new Date("2026-08-20T12:00:00.000Z") },
      fetchJson,
    });

    const result = await adapter.complete({
      capability: "answer",
      instructions: "secret traveler prompt with confirmation ABC123",
      schemaName: "ANSWER",
    });

    expect(fetchJson).toHaveBeenCalledWith(
      expect.objectContaining({
        timeoutMs: AMBLA_DEADLINE_MS,
        url: OPENROUTER_CHAT_URL,
        body: expect.objectContaining({
          model: DEFAULT_AMBLA_MODEL,
          provider: {
            allow_fallbacks: true,
            data_collection: "deny",
            only: [...APPROVED_OPENROUTER_PROVIDERS],
            require_parameters: true,
            zdr: true,
          },
        }),
      }),
    );
    expect(result.telemetry).toEqual({
      capability: "answer",
      inputTokens: 90,
      latencyMs: 0,
      model: DEFAULT_AMBLA_MODEL,
      outputTokens: 18,
      provider: "Novita",
    });
    expect(JSON.stringify(result.telemetry)).not.toMatch(/ABC123|secret traveler prompt/);
    expect(result.output).toMatchObject({ kind: "ANSWER" });
  });

  it("never selects a noncompliant provider endpoint even if OpenRouter returns one", async () => {
    const adapter = createOpenRouterAmblaAdapter({
      apiKey: "or-test-key-not-for-production",
      fetchJson: vi.fn().mockResolvedValue({
        choices: [{ message: { content: JSON.stringify({ kind: "ANSWER", summary: "no" }) } }],
        model: DEFAULT_AMBLA_MODEL,
        provider: "UnapprovedHost",
      }),
    });

    await expect(
      adapter.complete({
        capability: "answer",
        instructions: "Explain Thursday.",
        schemaName: "ANSWER",
      }),
    ).rejects.toBeInstanceOf(PrivacyPolicyError);
  });

  it("lets fixtures stand in for live OpenRouter during ordinary tests", async () => {
    const fixture = createFixtureAmblaAdapter({
      kind: "INSIGHT",
      reasons: [{ category: "PRIORITY", summary: "Must-see stays on Friday." }],
      summary: "Friday is the museum day.",
    });
    const result = await fixture.complete({
      capability: "insight",
      instructions: "Review Friday.",
      schemaName: "INSIGHT",
    });
    expect(result.output).toMatchObject({ kind: "INSIGHT" });
  });
});
