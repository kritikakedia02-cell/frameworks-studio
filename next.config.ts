import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next 16's `next dev` otherwise writes its own agent-rules block into CLAUDE.md.
  agentRules: false,
  // The local-only "N" badge would cover the Command tab of the phone screen. Errors still show.
  devIndicators: false,
};

export default nextConfig;
