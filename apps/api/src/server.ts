import { buildApi } from "./app.js";

const port = Number.parseInt(process.env.PORT ?? "3001", 10);
const host = process.env.HOST ?? "0.0.0.0";
const api = buildApi();

try {
  await api.listen({ host, port });
} catch (error) {
  api.log.error(error);
  process.exitCode = 1;
}
