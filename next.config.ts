import type { NextConfig } from "next";

// cacheComponents is deliberately off: the rules in
// docs/TECHNICAL_ARCHITECTURE.md exclude features that need state shared
// between instances.
const nextConfig: NextConfig = {
  output: "standalone",
  images: { unoptimized: true },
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
