import type { User } from "@ambla/domain";
import type { PrismaClient } from "@ambla/database";

export function toDomainUser(record: {
  authUserId: string;
  createdAt: Date;
  displayName: string;
  id: string;
  locale: string | null;
}): User {
  return {
    authUserId: record.authUserId,
    createdAt: record.createdAt,
    displayName: record.displayName,
    id: record.id,
    ...(record.locale ? { locale: record.locale } : {}),
  };
}

export function createPrismaUserRepository(client: PrismaClient) {
  return {
    async findByAuthUserId(authUserId: string): Promise<User | undefined> {
      const record = await client.user.findUnique({ where: { authUserId } });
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
  };
}
