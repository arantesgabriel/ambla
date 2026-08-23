import { describe, expect, it, vi } from "vitest";

import { createResendMagicLinkMailer } from "./auth-email.js";

describe("transactional Magic Link delivery", () => {
  it("sends a one-use link without returning or logging the token", async () => {
    const fetchImplementation = vi.fn<typeof fetch>(
      async () => new Response(JSON.stringify({ id: "email-1" }), { status: 200 }),
    );
    const mailer = createResendMagicLinkMailer({
      apiKey: "re_test_only_not_a_real_key",
      fetchImplementation,
      from: "Ambla <sign-in@auth.ambla.example>",
    });

    await expect(
      mailer.deliver({
        to: "ana@example.com",
        url: "https://api.ambla.example/v1/auth/magic-link/verify?token=private-token",
      }),
    ).resolves.toBeUndefined();

    expect(fetchImplementation).toHaveBeenCalledOnce();
    const [url, request] = fetchImplementation.mock.calls[0] ?? [];
    expect(url).toBe("https://api.resend.com/emails");
    expect(request?.headers).toMatchObject({ authorization: "Bearer re_test_only_not_a_real_key" });
    expect(String(request?.body)).toContain("private-token");
    expect(String(request?.body)).toContain("15 minutes");
  });

  it("fails closed when the email provider rejects delivery", async () => {
    const mailer = createResendMagicLinkMailer({
      apiKey: "re_test_only_not_a_real_key",
      fetchImplementation: async () => new Response("provider details", { status: 503 }),
      from: "Ambla <sign-in@auth.ambla.example>",
    });

    await expect(
      mailer.deliver({ to: "ana@example.com", url: "https://example.test/?token=secret" }),
    ).rejects.toThrow("Magic Link delivery failed");
  });
});
