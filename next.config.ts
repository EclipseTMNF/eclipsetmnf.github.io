import type { NextConfig } from "next";

// GitHub Pages serves the site from /<repo-name>; the deploy workflow passes that in as BASE_PATH.
const basePath = process.env.BASE_PATH || "";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
