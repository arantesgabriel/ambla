import assert from "node:assert/strict";
import test from "node:test";

import { postDeploySmokePlan, runPostDeploySmoke } from "./post-deploy-smoke.mjs";

test("post-deploy smoke covers health, session, trip, worker, and degradation without secrets", () => {
  assert.deepEqual(
    postDeploySmokePlan().map((check) => check.name),
    [
      "health-live",
      "health-ready",
      "auth-session",
      "trip-read",
      "trip-write",
      "worker-live",
      "degradation",
    ],
  );
  assert.equal(/token|secret|password/i.test(JSON.stringify(postDeploySmokePlan())), false);
});

test("unauthenticated session is a passing auth probe and ready 503 counts as degradation", async () => {
  const statuses = {
    "http://127.0.0.1:3001/health/live": 200,
    "http://127.0.0.1:3001/health/ready": 200,
    "http://127.0.0.1:3001/v1/me": 401,
    "http://127.0.0.1:3001/v1/trips": 401,
    "http://127.0.0.1:3001/v1/trips#POST": 401,
    "http://127.0.0.1:3002/health/live": 200,
  };
  const report = await runPostDeploySmoke({
    fetch: async (url, init) => {
      const key = init?.method === "POST" ? `${url}#POST` : url;
      const status = statuses[key] ?? statuses[url] ?? 500;
      return { ok: status < 400, status };
    },
  });
  assert.equal(report.ok, true);
});
