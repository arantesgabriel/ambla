import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { parseWebConfig } from "@ambla/config";
import type { NextConfig } from "next";

const rootEnv = resolve(import.meta.dirname, "../../.env");
if (existsSync(rootEnv)) {
  process.loadEnvFile(rootEnv);
}

// Next loads this module for both development startup and production builds.
// Fail here before rendering a client with an unusable API boundary.
const webConfig = parseWebConfig(process.env);
const apiOrigin = new URL(webConfig.apiUrl).origin;

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: `default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' ${apiOrigin} https:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`,
  },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
];

const nextConfig: NextConfig = {
  // Playwright targets 127.0.0.1 while the dev server may be opened via
  // localhost; without this Next dev blocks its own script chunks and pages
  // never hydrate. Dev-only setting, ignored in production builds.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  ...(process.env.AMBLA_NEXT_DIST_DIR ? { distDir: process.env.AMBLA_NEXT_DIST_DIR } : {}),
  async headers() {
    return [{ headers: securityHeaders, source: "/:path*" }];
  },
  output: "standalone",
  poweredByHeader: false,
  transpilePackages: ["@ambla/contracts", "@ambla/ui"],
};

export default nextConfig;
