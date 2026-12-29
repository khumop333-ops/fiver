/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  eslint: {
    // Lint is run explicitly via `npm run lint`; keep production builds deterministic.
    ignoreDuringBuilds: true,
  },
  typescript: {
    // `npm run typecheck` is the authoritative type gate.
    ignoreBuildErrors: false,
  },
  experimental: {
    serverComponentsExternalPackages: ["better-sqlite3"],
  },
};

export default nextConfig;
