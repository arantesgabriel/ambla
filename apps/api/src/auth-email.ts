export interface MagicLinkDelivery {
  deliver(message: { readonly to: string; readonly url: string }): Promise<void> | void;
}

export interface CreateResendMagicLinkMailerOptions {
  readonly apiKey: string;
  readonly fetchImplementation?: typeof fetch;
  readonly from: string;
}

export function createResendMagicLinkMailer(
  options: CreateResendMagicLinkMailerOptions,
): MagicLinkDelivery {
  const fetchImplementation = options.fetchImplementation ?? fetch;

  return {
    async deliver(message) {
      const response = await fetchImplementation("https://api.resend.com/emails", {
        body: JSON.stringify({
          from: options.from,
          html: [
            "<p>Use this one-time link to sign in to Ambla:</p>",
            `<p><a href="${escapeHtml(message.url)}">Sign in to Ambla</a></p>`,
            "<p>This link expires in 15 minutes. If you did not request it, you can ignore this email.</p>",
          ].join(""),
          subject: "Your Ambla sign-in link",
          text: `Use this one-time link to sign in to Ambla:\n\n${message.url}\n\nThis link expires in 15 minutes. If you did not request it, ignore this email.`,
          to: [message.to],
        }),
        headers: {
          authorization: `Bearer ${options.apiKey}`,
          "content-type": "application/json",
          "user-agent": "ambla-api/1.0",
        },
        method: "POST",
        signal: AbortSignal.timeout(5_000),
      });
      if (!response.ok) {
        throw new Error("Magic Link delivery failed");
      }
    },
  };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
