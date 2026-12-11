import type { NextConfig } from "next";

// Cache Components is intentionally OFF: every page here reads live order and
// price data from Supabase per request, so the classic dynamic model is simpler.
const nextConfig: NextConfig = {
  poweredByHeader: false,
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
