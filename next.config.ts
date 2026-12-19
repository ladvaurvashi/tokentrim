import type { NextConfig } from "next";

// Tailwind runs through PostCSS (postcss.config.mjs), which works with both
// webpack and Turbopack. We build with webpack because Windows Smart App Control
// can block Next.js's native compiler; webpack can fall back to the WASM compiler.
const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Loaded with Node's own require instead of being bundled. Webpack's bundle of
  // the Gemini SDK's HTTP client breaks at runtime ("Gaxios is not a constructor").
  serverExternalPackages: ["@google/genai"],
};

export default nextConfig;
