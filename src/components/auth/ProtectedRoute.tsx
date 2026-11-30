'use client'

/**
 * ProtectedRoute component.
 *
 * WHY a wrapper component instead of React Router's layout route?
 * Next.js App Router does not have React Router's Outlet mechanism. ProtectedRoute
 * is a Client Component that wraps its children, checks authentication state and
 * redirects to /login when no session is present.
 *
 * WHY a mounted state?
 * On the initial server render (and before hydration), localStorage is unavailable,
 * so isAuthenticated is always false. Without a mounted guard, the component would
 * render a redirect on every server-side render, causing a hydration mismatch.
 * The LoadingSpinner is shown until the client has mounted and the session restore
 * in AppProviders has run.
 *
 * The redirect preserves the current URL as `returnUrl` so the user is taken
 * back to their intended page after a successful login.
 */

import { useEffect, useState, type ReactNode } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { useAuth } from '@/hooks/useAuth'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'

/** Props for ProtectedRoute. */
interface ProtectedRouteProps {
  /** The content to render when the user is authenticated. */
  children: ReactNode
}

/**
 * Wrapper component that requires a valid authenticated session.
 *
 * Shows a loading spinner until the client has mounted (to avoid SSR/hydration
 * mismatch). After mounting, redirects to /login with a returnUrl when no
 * session is present.
 *
 * @param props.children - Rendered when the user is authenticated
 * @returns children when authenticated, LoadingSpinner while mounting, null while redirecting
 */
export function ProtectedRoute({ children }: ProtectedRouteProps): React.JSX.Element {
  const { isAuthenticated } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  // mounted guards against SSR mismatch: isAuthenticated is false on the server
  // because localStorage is unavailable. We defer the redirect check until after
  // hydration so the initial HTML matches the client's first render.
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    // This effect exists solely to flip mounted after hydration. Calling setState
    // here is intentional -- it triggers exactly one additional render to unblock
    // the auth check that cannot run during server-side rendering.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true)
  }, [])

  useEffect(() => {
    if (mounted && !isAuthenticated) {
      // Encode the current path as returnUrl so the LoginPage can navigate back.
      const returnUrl = encodeURIComponent(pathname)
      router.replace(`/login?returnUrl=${returnUrl}`)
    }
  }, [mounted, isAuthenticated, router, pathname])

  // Show spinner while the client is mounting and running session restore.
  if (!mounted) return <LoadingSpinner label="Checking session..." />
  // Show nothing while the redirect is in-flight.
  if (!isAuthenticated) return <></>

  return <>{children}</>
}
