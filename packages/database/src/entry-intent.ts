import type { AdditionalTripEntryIntent, EntryIntentStore } from "@ambla/application";
import type { TripDraft } from "@ambla/domain";

import { Prisma, type PrismaClient } from "./generated/prisma/client.js";

function toDraft(value: Prisma.JsonValue): TripDraft {
  if (!value || Array.isArray(value) || typeof value !== "object") {
    throw new Error("Persisted EntryIntent draft is invalid.");
  }
  const draft = value as Record<string, Prisma.JsonValue>;
  if (typeof draft.name !== "string" || typeof draft.defaultCurrency !== "string") {
    throw new Error("Persisted EntryIntent draft is invalid.");
  }
  return {
    defaultCurrency: draft.defaultCurrency,
    name: draft.name,
    ...(typeof draft.destination === "string" ? { destination: draft.destination } : {}),
    ...(typeof draft.endDate === "string" ? { endDate: draft.endDate } : {}),
    ...(typeof draft.startDate === "string" ? { startDate: draft.startDate } : {}),
  };
}

function toIntent(record: {
  action: string;
  browserBindingHash: string;
  cancelledAt: Date | null;
  consumedAt: Date | null;
  createdAt: Date;
  destination: string;
  draft: Prisma.JsonValue;
  expiresAt: Date;
  guestIdentityId: string;
  id: string;
  kind: string;
  updatedAt: Date;
}): AdditionalTripEntryIntent {
  if (
    record.action !== "CREATE_TRIP" ||
    record.destination !== "/trips/new" ||
    record.kind !== "plan-trip"
  ) {
    throw new Error("Persisted EntryIntent semantics are invalid.");
  }
  return {
    action: record.action,
    browserBindingHash: record.browserBindingHash,
    createdAt: record.createdAt,
    destination: record.destination,
    draft: toDraft(record.draft),
    expiresAt: record.expiresAt,
    guestIdentityId: record.guestIdentityId,
    id: record.id,
    kind: record.kind,
    updatedAt: record.updatedAt,
    ...(record.cancelledAt ? { cancelledAt: record.cancelledAt } : {}),
    ...(record.consumedAt ? { consumedAt: record.consumedAt } : {}),
  };
}

export function createPrismaEntryIntentStore(client: PrismaClient): EntryIntentStore {
  return {
    async cancel(browserBindingHash, cancelledAt) {
      await client.resumableEntryIntent.updateMany({
        data: { cancelledAt, updatedAt: cancelledAt },
        where: { browserBindingHash, cancelledAt: null, consumedAt: null },
      });
    },
    async find(browserBindingHash) {
      const record = await client.resumableEntryIntent.findUnique({ where: { browserBindingHash } });
      return record ? toIntent(record) : undefined;
    },
    async save(intent) {
      const draft = intent.draft as unknown as Prisma.InputJsonValue;
      const record = await client.resumableEntryIntent.upsert({
        create: {
          action: intent.action,
          browserBindingHash: intent.browserBindingHash,
          createdAt: intent.createdAt,
          destination: intent.destination,
          draft,
          expiresAt: intent.expiresAt,
          guestIdentityId: intent.guestIdentityId,
          id: intent.id,
          kind: intent.kind,
          updatedAt: intent.updatedAt,
        },
        update: {
          action: intent.action,
          cancelledAt: null,
          consumedAt: null,
          destination: intent.destination,
          draft,
          expiresAt: intent.expiresAt,
          guestIdentityId: intent.guestIdentityId,
          kind: intent.kind,
          updatedAt: intent.updatedAt,
        },
        where: { browserBindingHash: intent.browserBindingHash },
      });
      return toIntent(record);
    },
  };
}
