import * as Sentry from "@sentry/nextjs";

import { initializeWebSentry, type WebSentryOptions } from "./observability";

export function register(): void {
  initializeWebSentry(
    {
      init(options: WebSentryOptions) {
        Sentry.init(options);
      },
    },
    process.env,
  );
}

export const onRequestError = Sentry.captureRequestError;
