import { afterEach, describe, expect, it, vi } from "vitest";

import { createTripLiveConnection, type TripLiveSocket } from "./trip-live.js";

class FakeSocket implements TripLiveSocket {
  public readonly sent: string[] = [];
  private readonly listeners = new Map<string, Array<(event: { data?: unknown }) => void>>();

  public addEventListener(type: string, listener: (event: { data?: unknown }) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  public close(): void {}

  public emit(type: "close" | "message" | "open", data?: unknown): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener({ data });
    }
  }

  public send(payload: string): void {
    this.sent.push(payload);
  }
}

afterEach(() => vi.useRealTimers());

describe("Trip realtime recovery", () => {
  it("refetches after close, polls while degraded and resubscribes with the known revision", () => {
    vi.useFakeTimers();
    const sockets: FakeSocket[] = [];
    const invalidate = vi.fn();
    const connection = createTripLiveConnection({
      createSocket: () => {
        const socket = new FakeSocket();
        sockets.push(socket);
        return socket;
      },
      endpoint: "ws://api.test/v1/realtime",
      onInvalidate: invalidate,
      revision: 7,
      tripId: "trip-1",
    });

    connection.start();
    sockets[0]?.emit("open");
    expect(JSON.parse(sockets[0]?.sent[0] ?? "{}")).toEqual({
      lastRevision: 7,
      tripId: "trip-1",
      type: "subscribe",
    });

    sockets[0]?.emit("close");
    expect(invalidate).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(15_000);
    expect(invalidate).toHaveBeenCalledTimes(2);
    expect(sockets).toHaveLength(2);

    sockets[1]?.emit("open");
    vi.advanceTimersByTime(15_000);
    expect(invalidate).toHaveBeenCalledTimes(2);
    expect(JSON.parse(sockets[1]?.sent[0] ?? "{}")).toMatchObject({ lastRevision: 7 });

    connection.stop();
  });

  it("uses invalidation messages only as a signal to refetch REST truth", () => {
    const socket = new FakeSocket();
    const invalidate = vi.fn();
    const connection = createTripLiveConnection({
      createSocket: () => socket,
      endpoint: "ws://api.test/v1/realtime",
      onInvalidate: invalidate,
      revision: 3,
      tripId: "trip-1",
    });

    connection.start();
    socket.emit("message", JSON.stringify({ revision: 4, tripId: "trip-1", type: "invalidate" }));
    expect(invalidate).toHaveBeenCalledOnce();
    connection.stop();
  });
});
