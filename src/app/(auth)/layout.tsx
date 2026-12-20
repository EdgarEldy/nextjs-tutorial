/**
 * Auth layout: centered card layout for login, register and account activation pages.
 *
 * WHY a Server Component layout?
 * Next.js App Router layouts are Server Components by default. This layout has no
 * interactive state: it only positions its children inside a centered container.
 * Keeping it as a Server Component avoids sending unnecessary JavaScript to the
 * browser for static structural markup.
 *
 * WHY a route group (auth)?
 * The (auth) route group lets auth pages share this card layout without the
 * group name appearing in the URL. /login renders from (auth)/login/page.tsx
 * but the URL path is simply /login.
 */

import type { ReactNode } from 'react'

/** Props for AuthLayout. */
interface AuthLayoutProps {
  children: ReactNode
}

/**
 * Centered card layout for all auth pages.
 *
 * @param props.children - The auth page content (login form, register form, etc.)
 * @returns {React.JSX.Element} Full-height centered container with card styling
 */
export default function AuthLayout({ children }: AuthLayoutProps): React.JSX.Element {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 shadow-sm">
        {children}
      </div>
    </div>
  )
}
