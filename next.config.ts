import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // These read files with native code or load their own workers, so they stay unbundled.
  serverExternalPackages: ["@napi-rs/canvas", "mammoth", "pdfjs-dist", "sharp", "word-extractor"],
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
