import type { NextConfig } from "next";

// cacheComponents is deliberately off: the rules in
// docs/TECHNICAL_ARCHITECTURE.md exclude features that need state shared
// between instances.
const nextConfig: NextConfig = {
  output: "standalone",
  images: { unoptimized: true },
  // The worker must always be fetched fresh, or a fixed version would wait
  // behind a stale one (F-13).
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
