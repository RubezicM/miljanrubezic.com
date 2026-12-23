import type { NextConfig } from "next";

const config: NextConfig = { distDir: process.env.NEXT_DIST_DIR || '.next', output: "standalone", reactStrictMode: true, poweredByHeader: false, devIndicators: false, agentRules: false,
  watchOptions: { pollIntervalMs: 1000 }, // dev only: WSL misses file changes on Windows drives
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      { source: "/avatar/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=2592000" }] },
    ];
  },
};

export default config;
