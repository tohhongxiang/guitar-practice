import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every corner of the indicator covers a control on a phone: the playbar's Play or its fold button, the home link or
  // the theme toggle. Errors still show without it.
  devIndicators: false,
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
