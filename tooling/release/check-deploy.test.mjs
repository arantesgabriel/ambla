import assert from "node:assert/strict";
import test from "node:test";

import { assertDeployDefinitions } from "./check-deploy.mjs";

test("Railway deploy definitions build all services and keep migrations on the API", async () => {
  const { catalog, problems } = await assertDeployDefinitions();

  assert.deepEqual(problems, []);
  assert.deepEqual(
    catalog.services.map((service) => service.name),
    ["web", "api", "worker"],
  );
  assert.deepEqual(
    catalog.services.map((service) => service.sentryProject),
    ["ambla-web", "ambla-api", "ambla-worker"],
  );
});
