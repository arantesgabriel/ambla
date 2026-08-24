import { gzipSync } from "node:zlib";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

// First-load JS excludes Next polyfillFiles. Those are browser-capability shims, not
// AMBLA route code, matching the NFR exclusion of lazy capability chunks.
const PUBLIC_ENTRY_BUDGET = 180 * 1024;
const AUTHENTICATED_SHELL_BUDGET = 250 * 1024;

const PUBLIC_ROUTES = ["/(public)/page"];
const AUTHENTICATED_ROUTES = [
  "/trips/new/page",
  "/trips/[tripId]/itinerary/page",
  "/trips/[tripId]/today/page",
  "/trips/[tripId]/journey/page",
];

export function gzipSize(contents) {
  return gzipSync(contents).length;
}

export function collectRouteFiles(manifest, route) {
  const pages = manifest.pages ?? {};
  if (Array.isArray(pages[route])) {
    return pages[route];
  }
  const normalized = route.replace(/^\//, "");
  const match = Object.keys(pages).find((key) => key.replace(/^\//, "") === normalized);
  return match ? pages[match] : [];
}

function clientManifestPath(buildDirectory, route) {
  return path.join(
    buildDirectory,
    "server/app",
    `${route.replace(/^\//, "")}_client-reference-manifest.js`,
  );
}

function filesFromClientManifest(contents) {
  return [
    ...new Set(
      [...contents.matchAll(/(?:\/_next\/)?(static\/chunks\/[^"']+\.js)/g)].map(
        (match) => match[1],
      ),
    ),
  ];
}

export function resolveRouteFiles(buildDirectory, route, manifest) {
  if (manifest) {
    return collectRouteFiles(manifest, route);
  }

  const sharedManifestPath = path.join(buildDirectory, "build-manifest.json");
  if (!existsSync(sharedManifestPath)) {
    throw new Error(`Missing ${sharedManifestPath}. Run pnpm build first.`);
  }
  const shared = JSON.parse(readFileSync(sharedManifestPath, "utf8"));
  const files = [...(shared.rootMainFiles ?? [])];
  const clientManifest = clientManifestPath(buildDirectory, route);
  if (!existsSync(clientManifest)) {
    throw new Error(`Next.js client manifest missing for ${route}: ${clientManifest}`);
  }
  files.push(...filesFromClientManifest(readFileSync(clientManifest, "utf8")));
  return [...new Set(files)];
}

export function measureRoute(buildDirectory, route, manifest) {
  const files = [...new Set(resolveRouteFiles(buildDirectory, route, manifest))];
  if (files.length === 0) {
    throw new Error(`No first-load JS files found for ${route}.`);
  }
  let bytes = 0;
  for (const file of files) {
    if (!file.endsWith(".js")) {
      continue;
    }
    const absolute = path.join(buildDirectory, file.replace(/^\//, ""));
    if (!existsSync(absolute)) {
      throw new Error(`Missing bundle file for ${route}: ${file}`);
    }
    bytes += gzipSize(readFileSync(absolute));
  }
  return { bytes, files, route };
}

export function evaluateBundleBudgets(buildDirectory, manifest) {
  const findings = [];
  for (const route of PUBLIC_ROUTES) {
    const measured = measureRoute(buildDirectory, route, manifest);
    if (measured.bytes > PUBLIC_ENTRY_BUDGET) {
      findings.push(
        `${route} first-load JS is ${measured.bytes} gzip bytes; public/entry budget is ${PUBLIC_ENTRY_BUDGET}.`,
      );
    }
  }
  for (const route of AUTHENTICATED_ROUTES) {
    const measured = measureRoute(buildDirectory, route, manifest);
    if (measured.bytes > AUTHENTICATED_SHELL_BUDGET) {
      findings.push(
        `${route} first-load JS is ${measured.bytes} gzip bytes; authenticated shell budget is ${AUTHENTICATED_SHELL_BUDGET}.`,
      );
    }
  }
  return findings;
}

export const budgets = {
  authenticatedShell: AUTHENTICATED_SHELL_BUDGET,
  publicEntry: PUBLIC_ENTRY_BUDGET,
};
