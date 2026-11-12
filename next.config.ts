import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets a second dev server run side by side (e.g. NEXT_DIST_DIR=.next-alt on another port).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Server-only packages loaded at runtime by the custom server / route handlers.
  serverExternalPackages: ["baileys", "pino", "pg", "bcryptjs", "qrcode"],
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
