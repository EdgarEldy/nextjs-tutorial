'use client'

/**
 * RoleRoute component.
 *
 * WHY a separate component from ProtectedRoute?
 * ProtectedRoute checks only authentication (is there a session?).
 * RoleRoute checks authorisation (does the session have a specific role?).
 * Separating them makes the intent of each guard explicit in the route tree.
 *
 * RoleRoute should be used inside a component that is already protected by
 * ProtectedRoute so it only runs when authentication is confirmed. A user
 * without the required role sees a home-page redirect rather than an error.
 *
 * WHY no mounted guard here?
 * RoleRoute is used inside pages or layouts that are already wrapped by
 * ProtectedRoute, which handles the mounted/hydration concern. By the time
 * RoleRoute renders, the session is already confirmed.
 */

import { type ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { useHasRole } from '@/hooks/useHasRole'

/** Props for RoleRoute. */
interface RoleRouteProps {
  /** The role name required to access the content, e.g. 'ADMIN'. */
  role: string
  /** Content to render when the user holds the required role. */
  children: ReactNode
}

/**
 * Wrapper component that requires the authenticated user to hold a specific role.
 *
 * Redirects to the home page when the user does not hold the role. This prevents
 * non-admin users from accessing administration routes even if they know the URL.
 *
 * @param props.role - Required role name (case-insensitive)
 * @param props.children - Rendered when the user has the role
 * @returns children when authorised, redirects to / otherwise
 */
export function RoleRoute({ role, children }: RoleRouteProps): React.JSX.Element {
  const hasRole = useHasRole(role)

  if (!hasRole) {
    // Redirect to home. The user is authenticated but not authorised; a redirect
    // to home is safer than showing an empty page or a 403 error state.
    redirect('/')
  }

  return <>{children}</>
}
