import { describe, expect, it } from "vitest";

import { startWorkerHealthServer } from "./health.js";

describe("worker health routing", () => {
  it("reports live without the database and ready only when PostgreSQL answers", async () => {
    let ready = false;
    const server = await startWorkerHealthServer({
      check: async () => {
        if (!ready) {
          throw new Error("db");
        }
      },
      host: "127.0.0.1",
      port: 0,
    });

    const live = await fetch(`http://127.0.0.1:${String(server.port)}/health/live`);
    const unavailable = await fetch(`http://127.0.0.1:${String(server.port)}/health/ready`);
    ready = true;
    const available = await fetch(`http://127.0.0.1:${String(server.port)}/health/ready`);
    await server.close();

    expect(live.status).toBe(200);
    expect(await live.json()).toEqual({ service: "ambla-worker", status: "ok" });
    expect(unavailable.status).toBe(503);
    expect(available.status).toBe(200);
  });
});
