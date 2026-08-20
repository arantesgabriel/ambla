export const SESSION_IDLE_MS = 30 * 24 * 60 * 60 * 1000;
export const SESSION_ABSOLUTE_MS = 90 * 24 * 60 * 60 * 1000;
export const MAGIC_LINK_TTL_MS = 15 * 60 * 1000;

export interface SessionFreshness {
  readonly createdAt: Date;
  readonly lastActiveAt: Date;
}

export function isSessionWithinLifetime(session: SessionFreshness, now: Date): boolean {
  const createdAt = session.createdAt.getTime();
  const lastActiveAt = session.lastActiveAt.getTime();
  const current = now.getTime();
  return current - createdAt < SESSION_ABSOLUTE_MS && current - lastActiveAt < SESSION_IDLE_MS;
}
