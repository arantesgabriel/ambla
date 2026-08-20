import { parseWebConfig } from "@ambla/config";
import type { NextConfig } from "next";

// Next loads this module for both development startup and production builds.
// Fail here before rendering a client with an unusable API boundary.
parseWebConfig(process.env);

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  transpilePackages: ["@ambla/contracts", "@ambla/ui"],
};

export default nextConfig;
