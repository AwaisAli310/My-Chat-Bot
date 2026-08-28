import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: ['192.168.100.11'],
  serverExternalPackages: ["pdf-parse"],
};

export default nextConfig;
