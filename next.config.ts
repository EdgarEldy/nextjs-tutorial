/**
 * Next.js configuration.
 *
 * WHY a rewrite instead of a proxy?
 * The Next.js rewrite forwards requests matching /api/v1/* to the Spring Boot
 * backend without exposing the backend address in the browser. The browser sees
 * the same origin (/api/v1), which avoids CORS preflight requests in development.
 * In production, an equivalent rewrite or reverse-proxy rule must be configured
 * on the hosting platform (e.g. Vercel rewrites, nginx location block).
 *
 * The turbopack configuration keeps @tailwindcss/turbopack for Tailwind v4
 * CSS processing in the development server.
 */
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,

  /**
   * Rewrite /api/v1/* to the Spring Boot backend.
   * Change the destination when the backend runs on a different host or port.
   *
   * @returns Array of rewrite rules applied before routing
   */
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: 'http://localhost:8080/api/v1/:path*',
      },
    ]
  },

  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
}

export default nextConfig
