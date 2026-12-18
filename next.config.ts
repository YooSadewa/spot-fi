import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
      "maplibre-gl-worker.mjs": {
        condition: { query: "?url" },
        type: "asset",
      },
    },
  },
};

export default nextConfig;
