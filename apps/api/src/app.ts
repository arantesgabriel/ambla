import Fastify, { type FastifyInstance } from "fastify";

export function buildApi(): FastifyInstance {
  const api = Fastify();

  api.get("/", async () => ({ service: "ambla-api", status: "ready" }));

  return api;
}
