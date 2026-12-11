import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next 16's `next dev` otherwise writes its own agent-rules block into CLAUDE.md.
  agentRules: false,
};

export default nextConfig;
