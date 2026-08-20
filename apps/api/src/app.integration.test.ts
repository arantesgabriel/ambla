import { afterEach, describe, expect, it } from "vitest";

import { buildApi } from "./app.js";

const openApis = [] as ReturnType<typeof buildApi>[];

afterEach(async () => {
  await Promise.all(openApis.splice(0).map(async (api) => api.close()));
});

describe("minimal API entrypoint", () => {
  it("responds through Fastify without opening a network port", async () => {
    const api = buildApi();
    openApis.push(api);

    const response = await api.inject({ method: "GET", url: "/" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ service: "ambla-api", status: "ready" });
  });
});
