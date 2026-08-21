export interface RateLimitDecision {
  readonly allowed: boolean;
  readonly retryAfterSeconds: number;
}

export interface RateLimiter {
  take(key: string): RateLimitDecision;
}

export function createFixedWindowRateLimiter(options: {
  limit: number;
  windowMs: number;
}): RateLimiter {
  const hits = new Map<string, { count: number; windowStart: number }>();

  return {
    take(key: string): RateLimitDecision {
      const now = Date.now();
      const current = hits.get(key);
      if (!current || now - current.windowStart >= options.windowMs) {
        hits.set(key, { count: 1, windowStart: now });
        return { allowed: true, retryAfterSeconds: 0 };
      }
      if (current.count >= options.limit) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((current.windowStart + options.windowMs - now) / 1000),
        );
        return { allowed: false, retryAfterSeconds };
      }
      current.count += 1;
      return { allowed: true, retryAfterSeconds: 0 };
    },
  };
}

export const MAGIC_LINK_EMAIL_LIMIT = 5;
export const MAGIC_LINK_EMAIL_WINDOW_MS = 15 * 60 * 1000;
export const MAGIC_LINK_IP_LIMIT = 30;
export const MAGIC_LINK_IP_WINDOW_MS = 60 * 60 * 1000;
export const PUBLIC_API_LIMIT = 60;
export const PUBLIC_API_WINDOW_MS = 60 * 1000;
export const AUTHENTICATED_API_LIMIT = 300;
export const AUTHENTICATED_API_WINDOW_MS = 60 * 1000;
export const JOIN_SHARE_LIMIT = 30;
export const JOIN_SHARE_WINDOW_MS = 10 * 60 * 1000;
