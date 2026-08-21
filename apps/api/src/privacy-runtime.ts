import type { PrivacyCommands } from "@ambla/application";
import { createPrismaPrivacyCommands, type PrismaClient } from "@ambla/database";

export function createApiPrivacyCommands(client: PrismaClient): PrivacyCommands {
  return createPrismaPrivacyCommands(client);
}
