import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Permite empaquetar como export estático para Capacitor cuando se define CAP_BUILD=1.
  ...(process.env.CAP_BUILD === "1"
    ? { output: "export", images: { unoptimized: true } }
    : {}),
};

export default nextConfig;
