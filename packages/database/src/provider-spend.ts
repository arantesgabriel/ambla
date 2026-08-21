import { addUsdAmounts } from "@ambla/domain";
import type { ProviderSpendStore } from "@ambla/application";

import type { PrismaClient } from "./generated/prisma/client.js";

export function createPrismaProviderSpendStore(client: PrismaClient): ProviderSpendStore {
  return {
    async record(event) {
      await client.providerSpendEvent.create({
        data: {
          capability: event.capability,
          createdAt: event.createdAt,
          environment: event.environment,
          estimatedCostUsd: event.estimatedCostUsd,
          id: event.id,
          provider: event.provider,
          success: event.success,
          cacheOutcome: event.cacheOutcome ?? null,
          errorCategory: event.errorCategory ?? null,
          inputTokens: event.inputTokens ?? null,
          latencyMs: event.latencyMs ?? null,
          model: event.model ?? null,
          outputTokens: event.outputTokens ?? null,
          tripId: event.tripId ?? null,
          userId: event.userId ?? null,
        },
      });
    },
    async sumMonth(input) {
      const rows = await client.providerSpendEvent.findMany({
        select: { estimatedCostUsd: true },
        where: {
          createdAt: { gte: input.monthStart, lt: input.monthEnd },
          environment: input.environment,
        },
      });
      return rows.reduce(
        (total, row) => addUsdAmounts(total, row.estimatedCostUsd.toString()),
        "0.00",
      );
    },
  };
}
