import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every corner of the indicator covers a control on a phone: the playbar's Play or its fold button, the home link or
  // the theme toggle. Errors still show without it.
  devIndicators: false,
  // A phone on the home network opens the dev server by its LAN address. Without this, the dev server refuses that
  // origin and the page never hydrates.
  allowedDevOrigins: ["192.168.*.*"],
  cacheComponents: true,
  partialPrefetching: true,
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
