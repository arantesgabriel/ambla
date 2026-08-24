import type { User } from "@ambla/domain";
import type { PrismaClient } from "@ambla/database";

export function toDomainUser(record: {
  authUserId: string;
  createdAt: Date;
  displayName: string;
  id: string;
  locale: string | null;
  purgedAt?: Date | null;
}): User {
  return {
    authUserId: record.authUserId,
    createdAt: record.createdAt,
    displayName: record.displayName,
    id: record.id,
    ...(record.locale ? { locale: record.locale } : {}),
    ...(record.purgedAt ? { purgedAt: record.purgedAt } : {}),
  };
}

export function createPrismaUserRepository(client: PrismaClient) {
  return {
    async establish(user: User): Promise<User> {
      const record = await client.user.upsert({
        create: {
          authUserId: user.authUserId,
          createdAt: user.createdAt,
          displayName: user.displayName,
          id: user.id,
          updatedAt: user.createdAt,
          ...(user.locale === undefined ? {} : { locale: user.locale }),
        },
        update: {},
        where: { authUserId: user.authUserId },
      });
      return toDomainUser(record);
    },
    async findByAuthUserId(authUserId: string): Promise<User | undefined> {
      const record = await client.user.findUnique({ where: { authUserId } });
      return record ? toDomainUser(record) : undefined;
    },
    async findById(id: string): Promise<User | undefined> {
      const record = await client.user.findUnique({ where: { id } });
      return record ? toDomainUser(record) : undefined;
    },
    async saveProfile(user: User): Promise<User> {
      const record = await client.user.update({
        data: {
          displayName: user.displayName,
          locale: user.locale ?? null,
          purgedAt: user.purgedAt ?? null,
          updatedAt: user.purgedAt ?? new Date(),
        },
        where: { id: user.id },
      });
      return toDomainUser(record);
    },
  };
}
