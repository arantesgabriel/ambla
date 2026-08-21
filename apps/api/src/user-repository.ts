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
    async findByAuthUserId(authUserId: string): Promise<User | undefined> {
      const record = await client.user.findUnique({ where: { authUserId } });
      return record ? toDomainUser(record) : undefined;
    },
    async findById(id: string): Promise<User | undefined> {
      const record = await client.user.findUnique({ where: { id } });
      return record ? toDomainUser(record) : undefined;
    },
    async save(user: User): Promise<User> {
      const record = await client.user.create({
        data: {
          authUserId: user.authUserId,
          createdAt: user.createdAt,
          displayName: user.displayName,
          id: user.id,
          updatedAt: user.createdAt,
          ...(user.locale === undefined ? {} : { locale: user.locale }),
        },
      });
      return toDomainUser(record);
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
