"use client";

import { useEffect } from "react";

import { apiUrl } from "./api";

export interface TripLiveSocket {
  addEventListener(type: string, listener: (event: { data?: unknown }) => void): void;
  close(): void;
  send(payload: string): void;
}

interface TripLiveConnectionOptions {
  readonly createSocket: (endpoint: string) => TripLiveSocket;
  readonly endpoint: string;
  readonly onInvalidate: () => void;
  readonly revision: number;
  readonly tripId: string;
}

export function createTripLiveConnection(options: TripLiveConnectionOptions): {
  start(): void;
  stop(): void;
} {
  let socket: TripLiveSocket | undefined;
  let polling: ReturnType<typeof setInterval> | undefined;
  let reconnect: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  function stopPolling(): void {
    if (polling !== undefined) {
      clearInterval(polling);
      polling = undefined;
    }
  }

  function startPolling(): void {
    polling ??= setInterval(options.onInvalidate, 15_000);
  }

  function connect(): void {
    if (stopped) {
      return;
    }
    try {
      socket = options.createSocket(options.endpoint);
    } catch {
      options.onInvalidate();
      startPolling();
      reconnect = setTimeout(connect, 1_000);
      return;
    }
    const current = socket;
    current.addEventListener("open", () => {
      if (stopped) {
        return;
      }
      stopPolling();
      current.send(
        JSON.stringify({
          lastRevision: options.revision,
          tripId: options.tripId,
          type: "subscribe",
        }),
      );
    });
    current.addEventListener("message", (event) => {
      try {
        const payload = JSON.parse(String(event.data)) as { type?: string };
        if (payload.type === "invalidate") {
          options.onInvalidate();
        }
      } catch {
        return;
      }
    });
    current.addEventListener("close", () => {
      if (stopped) {
        return;
      }
      options.onInvalidate();
      startPolling();
      reconnect = setTimeout(connect, 1_000);
    });
  }

  return {
    start() {
      stopped = false;
      connect();
    },
    stop() {
      stopped = true;
      if (reconnect !== undefined) {
        clearTimeout(reconnect);
      }
      stopPolling();
      socket?.close();
    },
  };
}

export function useTripLive(
  tripId: string,
  revision: number | undefined,
  onInvalidate: () => void,
): void {
  useEffect(() => {
    if (!tripId || revision === undefined) {
      return;
    }
    const connection = createTripLiveConnection({
      createSocket: (endpoint) => new WebSocket(endpoint),
      endpoint: apiUrl("/v1/realtime").replace(/^http/, "ws"),
      onInvalidate,
      revision,
      tripId,
    });
    connection.start();
    return () => connection.stop();
  }, [onInvalidate, revision, tripId]);
}
