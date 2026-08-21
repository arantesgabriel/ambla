const UNSAFE_METHODS = new Set(["DELETE", "PATCH", "POST", "PUT"]);
const RATE_LIMIT_EXEMPT_PATHS = new Set(["/health/live", "/health/ready"]);

export const SECURITY_HEADERS = {
  "content-security-policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  "permissions-policy": "camera=(), microphone=(), geolocation=(self)",
  "referrer-policy": "strict-origin-when-cross-origin",
  "strict-transport-security": "max-age=63072000; includeSubDomains",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
} as const;

export function cookieHasAmblaSession(cookie: string | undefined): boolean {
  if (!cookie) {
    return false;
  }
  return /(?:^|;\s*)ambla\.(?:session_token|guest_session)=/.test(cookie);
}

export function requestOrigin(headers: {
  origin?: string | string[] | undefined;
  referer?: string | string[] | undefined;
}): string | undefined {
  const origin = headerValue(headers.origin);
  if (origin) {
    return origin;
  }
  const referer = headerValue(headers.referer);
  if (!referer) {
    return undefined;
  }
  try {
    return new URL(referer).origin;
  } catch {
    return undefined;
  }
}

export function isCsrfBlocked(input: {
  allowlist: readonly string[];
  cookie: string | undefined;
  method: string;
  origin: string | undefined;
}): boolean {
  if (!UNSAFE_METHODS.has(input.method.toUpperCase())) {
    return false;
  }
  if (!cookieHasAmblaSession(input.cookie)) {
    return false;
  }
  if (!input.origin) {
    return false;
  }
  return !input.allowlist.includes(input.origin);
}

export function isRateLimitExemptPath(path: string): boolean {
  return RATE_LIMIT_EXEMPT_PATHS.has(path.split("?")[0] ?? path);
}

function headerValue(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}
