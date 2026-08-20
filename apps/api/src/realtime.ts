import type { TripCommands } from "@ambla/application";
import type { FastifyInstance } from "fastify";

import type { AuthRuntime } from "./auth.js";
import { requireActor } from "./http.js";

export const DEFAULT_SOCKETS_PER_ACTOR = 5;

interface RealtimeSocket {
  close(code?: number, reason?: string): void;
  on(event: "close" | "message", listener: (raw?: Buffer | string) => void): void;
  readonly readyState: number;
  send(data: string): void;
}

interface RealtimeClient {
  readonly actorKey: string;
  lastRevision?: number;
  readonly socket: RealtimeSocket;
  tripId?: string;
}

export function registerRealtime(options: {
  api: FastifyInstance;
  auth: AuthRuntime;
  enabled: boolean;
  maxSocketsPerUser: number;
  subscribe: (
    listener: (signal: { revision: number; tripId: string }) => void,
  ) => Promise<() => Promise<void>>;
  trips: TripCommands;
}): { broadcast(signal: { revision: number; tripId: string }): void; close(): Promise<void> } {
  const clients = new Set<RealtimeClient>();
  let stop: (() => Promise<void>) | undefined;

  function actorKey(actor: {
    kind: string;
    guestIdentityId?: string;
    user?: { id: string };
  }): string {
    return actor.kind === "user"
      ? `user:${actor.user?.id ?? ""}`
      : `guest:${actor.guestIdentityId ?? ""}`;
  }

  function socketsFor(key: string): number {
    return [...clients].filter((client) => client.actorKey === key).length;
  }

  function broadcast(signal: { revision: number; tripId: string }): void {
    for (const client of clients) {
      if (client.tripId !== signal.tripId || client.socket.readyState !== 1) {
        continue;
      }
      client.socket.send(
        JSON.stringify({ revision: signal.revision, tripId: signal.tripId, type: "invalidate" }),
      );
    }
  }

  if (options.enabled) {
    void options.api.register(async (instance) => {
      await instance.register(import("@fastify/websocket"));
      instance.get("/v1/realtime", { websocket: true }, async (socket: RealtimeSocket, request) => {
        try {
          const actor = await requireActor(options.auth, options.trips, request);
          const key = actorKey(actor);
          if (socketsFor(key) >= options.maxSocketsPerUser) {
            socket.close(1008, "socket-limit");
            return;
          }
          const client: RealtimeClient = { actorKey: key, socket };
          clients.add(client);
          socket.on("message", (raw) => {
            void (async () => {
              try {
                const message = JSON.parse(String(raw)) as {
                  lastRevision?: number;
                  tripId?: string;
                  type?: string;
                };
                if (message.type !== "subscribe" || typeof message.tripId !== "string") {
                  return;
                }
                const loaded = await options.trips.getTrip({ actor, tripId: message.tripId });
                client.tripId = message.tripId;
                client.lastRevision = loaded.trip.revision;
                socket.send(
                  JSON.stringify({
                    revision: loaded.trip.revision,
                    tripId: message.tripId,
                    type: "subscribed",
                  }),
                );
                if (
                  typeof message.lastRevision === "number" &&
                  message.lastRevision < loaded.trip.revision
                ) {
                  socket.send(
                    JSON.stringify({
                      revision: loaded.trip.revision,
                      tripId: message.tripId,
                      type: "invalidate",
                    }),
                  );
                }
              } catch {
                socket.send(JSON.stringify({ type: "forbidden" }));
              }
            })();
          });
          socket.on("close", () => {
            clients.delete(client);
          });
        } catch {
          socket.close(1008, "unauthorized");
        }
      });
    });
    void options.subscribe(broadcast).then((unsubscribe) => {
      stop = unsubscribe;
    });
  }

  return {
    broadcast,
    async close() {
      await stop?.();
      for (const client of clients) {
        client.socket.close();
      }
      clients.clear();
    },
  };
}
