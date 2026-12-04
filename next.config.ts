import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  outputFileTracingIncludes: {
    "/api/generate": ["./content/guides/**"],
  },
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
