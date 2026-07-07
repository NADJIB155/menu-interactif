import type { NextConfig } from "next";

// Vercel builds and serves the app natively — no `output: "standalone"`
// needed (that mode is for self-hosting behind a custom server like the
// project's Caddyfile). Vercel detects Next.js automatically.
const nextConfig: NextConfig = {
  typescript: {
    // Real type errors now fail the build instead of being silently
    // deployed. Run `npx tsc --noEmit` locally before pushing if you want
    // to catch these before Vercel does.
    ignoreBuildErrors: false,
  },
  reactStrictMode: true,
};

export default nextConfig;
