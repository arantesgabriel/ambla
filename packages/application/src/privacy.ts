import {
  PROCESSING_INVENTORY,
  anonymizeUser,
  completePrivacyRequest,
  correctUserDisplayName,
  createOpaqueId,
  createPrivacyRequest,
  type PrivacyRequest,
  type ProcessingCategory,
  type User,
} from "@ambla/domain";

import { UnauthenticatedError } from "./errors.js";
import type { Clock, UserRepository } from "./identity.js";

export interface PersonalDataExportTrip {
  readonly destinationName?: string;
  readonly id: string;
  readonly name: string;
}

export interface PersonalDataExport {
  readonly exportedAt: string;
  readonly inventory: readonly ProcessingCategory[];
  readonly trips: readonly PersonalDataExportTrip[];
  readonly user: {
    readonly createdAt: string;
    readonly displayName: string;
    readonly id: string;
    readonly locale?: string;
  };
}

export interface PrivacyRequestRepository {
  listByUser(userId: string): Promise<PrivacyRequest[]>;
  listDueDeletions(now: Date): Promise<PrivacyRequest[]>;
  save(request: PrivacyRequest): Promise<PrivacyRequest>;
}

export interface PrivacyUserStore extends UserRepository {
  findById(id: string): Promise<User | undefined>;
  saveProfile(user: User): Promise<User>;
}

export type PrimaryDataPurgeOutcome =
  | { readonly kind: "already-completed" }
  | { readonly kind: "not-due" }
  | { readonly kind: "purged"; readonly user: User };

export function createPrivacyCommands(options: {
  clock?: Clock;
  completePrimaryDataPurge?: (
    request: PrivacyRequest,
    now: Date,
  ) => Promise<PrimaryDataPurgeOutcome>;
  listTrips: (userId: string) => Promise<readonly PersonalDataExportTrip[]>;
  requests: PrivacyRequestRepository;
  revokeSessions?: (authUserId: string) => Promise<void>;
  users: PrivacyUserStore;
}) {
  const clock = options.clock ?? { now: () => new Date() };

  async function activeUser(user: User): Promise<User> {
    const stored = (await options.users.findById(user.id)) ?? user;
    if (stored.purgedAt) {
      throw new UnauthenticatedError("This account is no longer available.");
    }
    return stored;
  }

  return {
    inventory() {
      return PROCESSING_INVENTORY;
    },

    async exportMyData(user: User): Promise<PersonalDataExport> {
      const active = await activeUser(user);
      const request = completePrivacyRequest(
        createPrivacyRequest({
          id: createOpaqueId(clock.now().getTime()),
          kind: "EXPORT",
          requestedAt: clock.now(),
          userId: user.id,
        }),
        clock.now(),
      );
      await options.requests.save(request);
      const trips = await options.listTrips(active.id);
      return {
        exportedAt: clock.now().toISOString(),
        inventory: PROCESSING_INVENTORY,
        trips,
        user: {
          createdAt: active.createdAt.toISOString(),
          displayName: active.displayName,
          id: active.id,
          ...(active.locale === undefined ? {} : { locale: active.locale }),
        },
      };
    },

    async correctMyProfile(user: User, displayName: string): Promise<User> {
      const active = await activeUser(user);
      const updated = await options.users.saveProfile(correctUserDisplayName(active, displayName));
      await options.requests.save(
        completePrivacyRequest(
          createPrivacyRequest({
            id: createOpaqueId(clock.now().getTime()),
            kind: "CORRECTION",
            requestedAt: clock.now(),
            userId: active.id,
          }),
          clock.now(),
        ),
      );
      return updated;
    },

    async requestDeletion(user: User): Promise<PrivacyRequest> {
      const active = await activeUser(user);
      const existing = (await options.requests.listByUser(active.id)).find(
        (request) => request.kind === "DELETION" && request.status === "ACCEPTED",
      );
      if (existing) {
        return existing;
      }
      return options.requests.save(
        createPrivacyRequest({
          id: createOpaqueId(clock.now().getTime()),
          kind: "DELETION",
          requestedAt: clock.now(),
          userId: user.id,
        }),
      );
    },

    async completeDuePurges(now = clock.now()): Promise<User[]> {
      const due = await options.requests.listDueDeletions(now);
      const purged: User[] = [];
      for (const request of due) {
        if (options.completePrimaryDataPurge) {
          const outcome = await options.completePrimaryDataPurge(request, now);
          if (outcome.kind === "purged") {
            purged.push(outcome.user);
          }
          continue;
        }
        const user = await options.users.findById(request.userId);
        if (!user || user.purgedAt) {
          await options.requests.save(completePrivacyRequest(request, now));
          continue;
        }
        const anonymized = await options.users.saveProfile(anonymizeUser(user, now, request));
        await options.revokeSessions?.(anonymized.authUserId);
        await options.requests.save(completePrivacyRequest(request, now));
        purged.push(anonymized);
      }
      return purged;
    },
  };
}

export type PrivacyCommands = ReturnType<typeof createPrivacyCommands>;
