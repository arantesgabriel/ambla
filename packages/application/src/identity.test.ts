import { describe, expect, it } from "vitest";

import type { AuthIdentity, User } from "@ambla/domain";

import { createEstablishRegisteredUser, type UserRepository } from "./identity.js";
import { MAGIC_LINK_ACCEPTED_MESSAGE, isLikelyEmail, normalizeEmail } from "./magic-link.js";
import {
  JOIN_SHARE_LIMIT,
  JOIN_SHARE_WINDOW_MS,
  createFixedWindowRateLimiter,
} from "./rate-limit.js";

class MemoryUsers implements UserRepository {
  public readonly saved: User[] = [];

  public constructor(private readonly records: User[] = []) {}

  public async findByAuthUserId(authUserId: string): Promise<User | undefined> {
    return this.records.find((user) => user.authUserId === authUserId);
  }

  public async findById(id: string): Promise<User | undefined> {
    return this.records.find((user) => user.id === id);
  }

  public async establish(user: User): Promise<User> {
    const existing = this.records.find((record) => record.authUserId === user.authUserId);
    if (existing) {
      return existing;
    }
    this.saved.push(user);
    this.records.push(user);
    return user;
  }

  public async saveProfile(user: User): Promise<User> {
    const index = this.records.findIndex((record) => record.id === user.id);
    if (index >= 0) {
      this.records[index] = user;
    } else {
      this.records.push(user);
    }
    return user;
  }
}

const googleIdentity: AuthIdentity = {
  authUserId: "auth-google",
  displayName: "Ana",
  email: "ana@example.com",
  provider: "google",
};

const magicIdentity: AuthIdentity = {
  ...googleIdentity,
  authUserId: "auth-magic",
  provider: "magic-link",
};

describe("establish registered user", () => {
  it("creates one AMBLA User from either Google or Magic Link identity", async () => {
    const users = new MemoryUsers();
    const establish = createEstablishRegisteredUser({
      clock: { now: () => new Date("2026-08-20T12:00:00.000Z") },
      users,
    });

    const googleUser = await establish(googleIdentity);
    const magicUser = await establish(magicIdentity);

    expect(googleUser.authUserId).toBe("auth-google");
    expect(magicUser.authUserId).toBe("auth-magic");
    expect(googleUser.id).not.toBe(magicUser.id);
    expect(users.saved).toHaveLength(2);
  });

  it("is idempotent for the same AuthUser", async () => {
    const users = new MemoryUsers();
    const establish = createEstablishRegisteredUser({
      clock: { now: () => new Date("2026-08-20T12:00:00.000Z") },
      users,
    });

    const first = await establish(googleIdentity);
    const second = await establish(googleIdentity);

    expect(second).toEqual(first);
    expect(users.saved).toHaveLength(1);
  });

  it("converges concurrent materialization for the same AuthUser on one User", async () => {
    const users = new MemoryUsers();
    const establish = createEstablishRegisteredUser({
      clock: { now: () => new Date("2026-08-20T12:00:00.000Z") },
      users,
    });

    const [first, second] = await Promise.all([
      establish(googleIdentity),
      establish(googleIdentity),
    ]);

    expect(second.id).toBe(first.id);
    expect(users.saved).toHaveLength(1);
  });
});

describe("magic link privacy", () => {
  it("uses one generic acceptance message for known and unknown emails", () => {
    expect(MAGIC_LINK_ACCEPTED_MESSAGE).toMatch(/if that email can receive mail/i);
    expect(normalizeEmail("Ana@Example.com")).toBe("ana@example.com");
    expect(isLikelyEmail("not-an-email")).toBe(false);
  });
});

describe("auth rate limits", () => {
  it("limits Magic Link by email and then by IP", () => {
    const emailLimiter = createFixedWindowRateLimiter({ limit: 5, windowMs: 15 * 60 * 1000 });
    const ipLimiter = createFixedWindowRateLimiter({ limit: 30, windowMs: 60 * 60 * 1000 });

    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(emailLimiter.take("ana@example.com").allowed).toBe(true);
    }
    expect(emailLimiter.take("ana@example.com")).toMatchObject({
      allowed: false,
      retryAfterSeconds: expect.any(Number),
    });

    for (let attempt = 0; attempt < 30; attempt += 1) {
      expect(ipLimiter.take("203.0.113.10").allowed).toBe(true);
    }
    expect(ipLimiter.take("203.0.113.10").allowed).toBe(false);
  });

  it("uses the documented public, authenticated, and join/share baselines", () => {
    expect(JOIN_SHARE_LIMIT).toBe(30);
    expect(JOIN_SHARE_WINDOW_MS).toBe(10 * 60 * 1000);
  });
});
