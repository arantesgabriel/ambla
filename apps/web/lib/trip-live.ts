"use client";

import { useEffect } from "react";

import { apiUrl } from "./api";

export function useTripLive(
  tripId: string,
  revision: number | undefined,
  onInvalidate: () => void,
): void {
  useEffect(() => {
    if (!tripId || revision === undefined) {
      return;
    }
    const endpoint = apiUrl("/v1/realtime").replace(/^http/, "ws");
    let socket: WebSocket;
    try {
      socket = new WebSocket(endpoint);
    } catch {
      return;
    }
    socket.addEventListener("open", () => {
      socket.send(JSON.stringify({ lastRevision: revision, tripId, type: "subscribe" }));
    });
    socket.addEventListener("message", (event) => {
      try {
        const payload = JSON.parse(String(event.data)) as { type?: string };
        if (payload.type === "invalidate") {
          onInvalidate();
        }
      } catch {
        return;
      }
    });
    return () => {
      socket.close();
    };
  }, [onInvalidate, revision, tripId]);
}
