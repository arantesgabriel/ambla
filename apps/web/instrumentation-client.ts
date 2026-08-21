const clientEnvironment = {
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY: process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY,
  NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
};

const sentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

async function initializeClientSentry(): Promise<void> {
  if (!sentryDsn) {
    return;
  }

  const [Sentry, { initializeWebSentry }] = await Promise.all([
    import("@sentry/nextjs"),
    import("./observability"),
  ]);
  initializeWebSentry(Sentry, clientEnvironment);
}

void initializeClientSentry().catch(() => {
  // Observability must never make the core Trip unusable.
});

void import("./lib/web-vitals")
  .then(({ observeCoreWebVitals, recordCoreWebVital }) => {
    observeCoreWebVitals(recordCoreWebVital);
  })
  .catch(() => undefined);

export function onRouterTransitionStart(href: string, navigationType: string): void {
  if (!sentryDsn) {
    return;
  }

  void import("@sentry/nextjs").then(
    (Sentry) => Sentry.captureRouterTransitionStart(href, navigationType),
    () => undefined,
  );
}
