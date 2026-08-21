import type { PrivacyRequest } from "@ambla/domain";
import type { PrismaClient } from "@ambla/database";
import type { PrivacyRequestRepository } from "@ambla/application";

function toDomain(record: {
  completedAt: Date | null;
  id: string;
  kind: PrivacyRequest["kind"];
  purgeDueAt: Date | null;
  requestedAt: Date;
  status: PrivacyRequest["status"];
  userId: string;
}): PrivacyRequest {
  return {
    id: record.id,
    kind: record.kind,
    requestedAt: record.requestedAt,
    status: record.status,
    userId: record.userId,
    ...(record.completedAt ? { completedAt: record.completedAt } : {}),
    ...(record.purgeDueAt ? { purgeDueAt: record.purgeDueAt } : {}),
  };
}

export function createPrismaPrivacyRequestRepository(
  client: PrismaClient,
): PrivacyRequestRepository {
  return {
    async listByUser(userId) {
      const records = await client.privacyRequest.findMany({
        orderBy: { requestedAt: "desc" },
        where: { userId },
      });
      return records.map(toDomain);
    },
    async listDueDeletions(now) {
      const records = await client.privacyRequest.findMany({
        where: {
          kind: "DELETION",
          purgeDueAt: { lte: now },
          status: "ACCEPTED",
        },
      });
      return records.map(toDomain);
    },
    async save(request) {
      const data = {
        completedAt: request.completedAt ?? null,
        kind: request.kind,
        purgeDueAt: request.purgeDueAt ?? null,
        requestedAt: request.requestedAt,
        status: request.status,
        updatedAt: request.completedAt ?? request.requestedAt,
        userId: request.userId,
      };
      const record = await client.privacyRequest.upsert({
        create: { ...data, createdAt: request.requestedAt, id: request.id },
        update: data,
        where: { id: request.id },
      });
      return toDomain(record);
    },
  };
}
