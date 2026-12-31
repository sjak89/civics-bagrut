import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // The open app compares this with the version of the server, see use-fresh-version.ts.
  env: { NEXT_PUBLIC_APP_VERSION: process.env.VERCEL_GIT_COMMIT_SHA ?? "local" },
  cacheComponents: true,
  partialPrefetching: true,
  // These read files with native code or load their own workers, so they stay unbundled.
  serverExternalPackages: ["@napi-rs/canvas", "mammoth", "pdfjs-dist", "sharp", "word-extractor"],
  // pdf.js loads these while it runs, so the build does not find them. Without them every PDF
  // fails on a host that receives only the files that the build found, such as Vercel.
  outputFileTracingIncludes: {
    "/api/**": [
      "./node_modules/pdfjs-dist/package.json",
      "./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
      "./node_modules/pdfjs-dist/{standard_fonts,wasm}/*",
    ],
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // The microphone is for the oral exam only, and never for a page inside a frame.
          { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
        ],
      },
      // The pictures and sounds of the feed are heavy, so a phone keeps them. A file that changes
      // gets a new address, see src/features/feed/art.ts.
      {
        source: "/feed-media/(.*)",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      // A stale copy would keep an old version of the app alive on phones.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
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
