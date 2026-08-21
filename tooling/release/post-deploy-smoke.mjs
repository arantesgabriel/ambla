import { fileURLToPath } from "node:url";
import path from "node:path";

const DEFAULT_CHECKS = [
  { name: "health-live", method: "GET", path: "/health/live" },
  { name: "health-ready", method: "GET", path: "/health/ready" },
  { name: "auth-session", method: "GET", path: "/v1/me" },
  { name: "trip-read", method: "GET", path: "/v1/trips" },
  { name: "trip-write", method: "POST", path: "/v1/trips" },
  { name: "worker-live", method: "GET", path: "/health/live", target: "worker" },
  { name: "degradation", method: "GET", path: "/health/ready" },
];

export function postDeploySmokePlan(options = {}) {
  const apiBase = options.apiBaseUrl ?? "http://127.0.0.1:3001";
  const workerBase = options.workerBaseUrl ?? "http://127.0.0.1:3002";
  return DEFAULT_CHECKS.map((check) => ({
    ...check,
    url: `${check.target === "worker" ? workerBase : apiBase}${check.path}`,
  }));
}

export async function runPostDeploySmoke(options = {}) {
  const fetchImpl = options.fetch ?? fetch;
  const cookie = options.sessionCookie;
  const results = [];

  for (const check of postDeploySmokePlan(options)) {
    const headers = {};
    if (cookie && check.path !== "/health/live" && check.path !== "/health/ready") {
      headers.cookie = cookie;
    }
    if (check.method === "POST") {
      headers["content-type"] = "application/json";
    }
    const response = await fetchImpl(check.url, {
      headers,
      method: check.method,
      ...(check.method === "POST"
        ? { body: JSON.stringify({ defaultCurrency: "EUR", name: "Smoke trip" }) }
        : {}),
    });
    const ok =
      check.name === "degradation"
        ? response.status === 200 || response.status === 503
        : response.ok || response.status === 401;
    results.push({ name: check.name, ok, status: response.status });
    if (!ok && !options.continueOnFailure) {
      break;
    }
  }

  return {
    ok: results.every((result) => result.ok) && results.length === DEFAULT_CHECKS.length,
    results,
  };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain && !process.argv.includes("--dry-run")) {
  const report = await runPostDeploySmoke({
    apiBaseUrl: process.env.API_BASE_URL,
    sessionCookie: process.env.AMBLA_SMOKE_SESSION_COOKIE,
    workerBaseUrl: process.env.WORKER_BASE_URL,
  });
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = report.ok ? 0 : 1;
}

if (isMain && process.argv.includes("--dry-run")) {
  console.log(JSON.stringify({ dryRun: true, plan: postDeploySmokePlan() }, null, 2));
}
