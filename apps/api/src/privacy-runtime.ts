import { createPrivacyCommands, type PrivacyCommands } from "@ambla/application";
import type { PrismaClient } from "@ambla/database";
import { createPrismaTripWorkspace } from "@ambla/database";

import { createPrismaPrivacyRequestRepository } from "./privacy-repository.js";
import { createPrismaUserRepository } from "./user-repository.js";

export function createApiPrivacyCommands(
  client: PrismaClient,
  workspace = createPrismaTripWorkspace(client),
): PrivacyCommands {
  return createPrivacyCommands({
    listTrips: async (userId) => {
      const trips = await workspace.listTripsForUser(userId);
      return Promise.all(
        trips.map(async (trip) => {
          const destinations = await workspace.listDestinations(trip.id);
          return {
            id: trip.id,
            name: trip.name,
            ...(destinations[0]?.name ? { destinationName: destinations[0].name } : {}),
          };
        }),
      );
    },
    requests: createPrismaPrivacyRequestRepository(client),
    revokeSessions: async (authUserId) => {
      await client.authSession.deleteMany({ where: { userId: authUserId } });
      await client.authUser.update({
        data: {
          email: `purged-${authUserId}@purged.invalid`,
          name: "Deleted traveler",
          updatedAt: new Date(),
        },
        where: { id: authUserId },
      });
    },
    users: createPrismaUserRepository(client),
  });
}
