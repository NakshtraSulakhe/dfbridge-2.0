import type { NextConfig } from 'next';

const envDevOrigins = (process.env.NEXT_ALLOWED_DEV_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  ...(process.env.NEXT_OUTPUT_STANDALONE === 'true' ? { output: 'standalone' as const } : {}),
  allowedDevOrigins: Array.from(new Set(['localhost', '127.0.0.1', '192.168.10.174', ...envDevOrigins])),
  transpilePackages: [
    '@dfbridge/permissions',
    '@dfbridge/shared-types',
    '@dfbridge/ui',
    '@dfbridge/validation',
  ],
};

export default nextConfig;
