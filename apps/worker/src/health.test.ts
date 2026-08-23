import { describe, expect, it } from "vitest";

import { workerHealthResponse } from "./health.js";

describe("worker health routing", () => {
  it("reports live without the database and ready only when PostgreSQL answers", async () => {
    let ready = false;
    const check = async () => {
      if (!ready) {
        throw new Error("db");
      }
    };

    const live = await workerHealthResponse("/health/live", check);
    const unavailable = await workerHealthResponse("/health/ready", check);
    ready = true;
    const available = await workerHealthResponse("/health/ready", check);

    expect(live.status).toBe(200);
    expect(live.body).toEqual({ service: "ambla-worker", status: "ok" });
    expect(unavailable.status).toBe(503);
    expect(available.status).toBe(200);
  });
});
