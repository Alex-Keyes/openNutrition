import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  // Native / WASM packages are loaded from node_modules at runtime instead of being bundled.
  serverExternalPackages: ['web-push', 'sharp', '@electric-sql/pglite', 'postgres'],
  // The Claude Agent SDK is imported at runtime only (src/modules/ai/claude.ts) and must never
  // ride into the default image: the app-claude Docker target copies it in on purpose.
  outputFileTracingExcludes: { '*': ['node_modules/@anthropic-ai/**'] },
  async redirects() {
    return [{ source: '/insights', destination: '/stats', permanent: true }]
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'same-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
        ],
      },
    ]
  },
}

export default nextConfig
