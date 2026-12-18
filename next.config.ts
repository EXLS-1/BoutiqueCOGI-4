import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    serverActions: {
      bodySizeLimit: "42mb",
    },
  },
  cacheComponents: false,
  partialPrefetching: false,
  // removed: output: "standalone" (dev-only, causes issues with Turbopack hot reload)
  // removed: webpack config (ignored by Turbopack, can cause conflicts)
  // removed: turbopack.rules for *.css (let Next.js/Tailwind handle CSS natively)

  // If CSS/Tailwind custom rules are needed, use the proper @tailwindcss/turbopack
  // package instead of manual webpack rules.
};

export default nextConfig;
