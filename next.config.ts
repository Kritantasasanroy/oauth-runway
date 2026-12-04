import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  outputFileTracingIncludes: {
    "/api/generate": ["./content/guides/**"],
    "/apps/*": ["./content/guides/**"],
    "/apps/*/opengraph-image": ["./content/guides/**"],
  },
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
