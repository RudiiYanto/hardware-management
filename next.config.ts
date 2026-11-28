import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ['sql.js', 'better-sqlite3'],
};

export default nextConfig;
