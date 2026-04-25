import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  },
  // Allow HMR from any device on the local network (phones, tablets, etc.)
  allowedDevOrigins: ["*"],
};

export default nextConfig;
