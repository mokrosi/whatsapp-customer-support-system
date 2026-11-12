import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
