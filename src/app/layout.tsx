/**
 * Root layout: outermost HTML document wrapper for the entire application.
 *
 * WHY a Server Component root layout?
 * Next.js requires the root layout to be a Server Component. It sets the HTML
 * lang attribute, loads fonts, injects global CSS and wraps every route in
 * AppProviders (QueryClientProvider + Toaster + session restore). AppProviders
 * is itself a Client Component, so the 'use client' boundary is at that layer.
 *
 * WHY Inter instead of Geist?
 * The ShopAdmin design uses Inter, which matches the indigo-primary palette from
 * globals.css. Geist is replaced here to maintain visual consistency with the
 * React tutorial reference implementation.
 */

import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { AppProviders } from '@/providers/AppProviders'

// Inter is loaded at build time by next/font; it is self-hosted, no external request.
const inter = Inter({
  subsets: ['latin'],
  // CSS variable lets Tailwind's font-sans utility pick up the loaded font.
  variable: '--font-sans',
})

export const metadata: Metadata = {
  title: 'ShopAdmin',
  description: 'Next.js 16 App Router tutorial: admin dashboard for a Spring Boot REST API.',
}

/** Props for RootLayout. */
interface RootLayoutProps {
  children: React.ReactNode
}

/**
 * Root HTML document wrapper. Applies the font CSS variable and global styles,
 * then renders AppProviders around all nested routes and layouts.
 *
 * @param props.children - Nested layouts and pages resolved by the router
 * @returns {React.JSX.Element} The full HTML document shell
 */
export default function RootLayout({ children }: RootLayoutProps): React.JSX.Element {
  return (
    // suppressHydrationWarning is needed because AppProviders reads localStorage
    // in useEffect to restore dark mode, which causes the 'dark' class to differ
    // between server HTML and the first client render.
    <html lang="en" className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  )
}
