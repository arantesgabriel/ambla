import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "./generated/prisma/client.js";

export { PrismaClient } from "./generated/prisma/client.js";

export interface DatabaseOptions {
  readonly url: string;
}

export interface DatabaseRuntime {
  readonly client: PrismaClient;
  check(): Promise<void>;
  disconnect(): Promise<void>;
}

export function createDatabase(options: DatabaseOptions): DatabaseRuntime {
  const client = new PrismaClient({ adapter: new PrismaPg(options.url) });

  return {
    client,
    async check(): Promise<void> {
      await client.$queryRaw`SELECT 1`;
    },
    async disconnect(): Promise<void> {
      await client.$disconnect();
    },
  };
}
