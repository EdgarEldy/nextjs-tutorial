'use client'

/**
 * AppProviders -- root client-side provider tree.
 *
 * WHY 'use client'?
 * This component reads localStorage (session restore), subscribes to Zustand
 * and mounts the QueryClientProvider context. All three require the browser
 * environment. Marking it 'use client' creates the client boundary so the
 * Server Component root layout can wrap its children in this provider without
 * becoming a client component itself.
 *
 * Session lifecycle:
 * 1. App start  -> useEffect reads localStorage and calls setToken().
 * 2. Login      -> auth.service calls setToken() with the returned JWT.
 * 3. 401 error  -> axios interceptor calls clearToken() and redirects.
 * 4. Logout     -> auth.service calls POST /auth/logout then clearToken().
 */

import { QueryClientProvider } from '@tanstack/react-query'
import { useEffect, type ReactNode } from 'react'
import { Toaster } from 'sonner'
import { queryClient } from '@/lib/queryClient'
import { decodeJwt, isTokenValid } from '@/lib/jwt'
import { useAuthStore } from '@/stores/auth.store'
import type { AppError } from '@/types/api'
import { toast } from 'sonner'

// ---------------------------------------------------------------------------
// Global mutation onError handler.
// Mutations that fail with FORBIDDEN, SERVER, or NETWORK errors would
// otherwise go unhandled: individual dialogs only handle VALIDATION,
// CONFLICT, and BUSINESS_RULE inline. Setting this once here means every
// useMutation in every feature automatically gets a toast for those three
// kinds without any per-feature boilerplate.
//
// CONFLICT and BUSINESS_RULE are intentionally excluded: they carry backend
// messages that dialogs must display inline to keep the form open and
// give the user a chance to correct the problem.
// UNAUTHENTICATED is handled by the Axios interceptor (clear session +
// redirect), so it never reaches TanStack Query's onError.
// ---------------------------------------------------------------------------
queryClient.setDefaultOptions({
  mutations: {
    onError: (error) => {
      // The Axios interceptor re-throws AppError, not AxiosError, so the cast
      // is safe as long as all network calls go through the api/publicApi instances.
      const appErr = error as unknown as AppError
      if (appErr.kind === 'FORBIDDEN') {
        toast.error(appErr.message)
      } else if (appErr.kind === 'SERVER' || appErr.kind === 'NETWORK') {
        toast.error(appErr.message)
      }
      // CONFLICT and BUSINESS_RULE are handled inline in dialogs.
    },
  },
})

/** Props for AppProviders. */
interface AppProvidersProps {
  /** The Next.js page tree to wrap with providers. */
  children: ReactNode
}

/**
 * Wraps the application tree with QueryClientProvider, session restore and
 * the Toaster notification portal.
 *
 * Session restore reads the JWT from localStorage in a useEffect (after
 * hydration) so the initial server render is consistent -- the server never
 * has access to localStorage.
 *
 * @param props.children - The Next.js page tree
 * @returns Provider-wrapped children with global toast portal
 */
export function AppProviders({ children }: AppProvidersProps): React.JSX.Element {
  const { setToken, clearToken } = useAuthStore()

  useEffect(() => {
    // Attempt to restore the session from a previously stored JWT.
    // This runs once on mount (empty dependency array) after hydration.
    const stored = localStorage.getItem('token')

    if (!stored) return

    const claims = decodeJwt(stored)

    if (!claims || !isTokenValid(claims)) {
      // Token is missing, malformed or expired: clear any stale state.
      clearToken()
      return
    }

    // Token is valid: rebuild the Zustand store from it.
    // The user profile (currentUser) will be loaded by the auth service in
    // feature/auth when it calls GET /auth/me after restoring the session.
    setToken(stored)
  }, [setToken, clearToken])

  return (
    // QueryClientProvider makes `queryClient` available to every useQuery and
    // useMutation hook in the tree via React Context.
    <QueryClientProvider client={queryClient}>
      {children}

      {/*
        Toaster renders the toast notification portal.
        position="top-right" matches the design mockup.
        It must be inside QueryClientProvider so toasts triggered by mutation
        onError have access to the same provider tree.
      */}
      <Toaster
        position="top-right"
        toastOptions={{
          // Default toast duration: 4 seconds
          duration: 4000,
        }}
      />
    </QueryClientProvider>
  )
}
