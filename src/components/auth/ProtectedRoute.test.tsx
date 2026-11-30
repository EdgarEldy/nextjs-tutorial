/**
 * Tests for ProtectedRoute and RoleRoute.
 *
 * WHY these tests?
 * ProtectedRoute and RoleRoute are the gatekeepers for all authenticated and
 * role-restricted sections. If they fail to call router.replace or fail to
 * render children, the entire RBAC model is broken.
 *
 * Key differences from the React tutorial version:
 * - There is no MemoryRouter: navigation is handled by Next.js router mocks
 * - ProtectedRoute wraps children as a prop (not React Router Outlet)
 * - router.replace is verified on the shared mock from test/setup.ts
 * - The 'mounted' state defers auth checks past the first render; tests
 *   use waitFor to let effects run after render.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { useRouter } from 'next/navigation'
import { ProtectedRoute } from './ProtectedRoute'
import { RoleRoute } from './RoleRoute'
import { useAuthStore } from '@/stores/auth.store'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Build a minimal valid JWT for testing. */
function makeToken(roles: string[] = []): string {
  const payload = {
    sub: 'alice',
    roles,
    permissions: [],
    exp: Math.floor(Date.now() / 1000) + 3600,
    jti: 'test',
  }
  const b64 = (o: object) =>
    btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
  return `${b64({ alg: 'HS256' })}.${b64(payload)}.sig`
}

beforeEach(() => {
  useAuthStore.getState().clearToken()
  localStorage.clear()
  vi.clearAllMocks()
})

// ---------------------------------------------------------------------------
// ProtectedRoute
// ---------------------------------------------------------------------------

describe('ProtectedRoute', () => {
  it('calls router.replace with /login?returnUrl= when not authenticated', async () => {
    // Capture the replace mock from the first useRouter() call that the component makes.
    const { replace } = useRouter()

    render(
      <ProtectedRoute>
        <div>Protected content</div>
      </ProtectedRoute>,
    )

    // waitFor lets the useEffect that fires the redirect complete.
    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith(expect.stringMatching(/^\/login\?returnUrl=/))
    })
  })

  it('does not render children when not authenticated', async () => {
    render(
      <ProtectedRoute>
        <div>Protected content</div>
      </ProtectedRoute>,
    )

    // ProtectedRoute renders <></> (blank) while the redirect is in-flight.
    await waitFor(() => {
      expect(screen.queryByText('Protected content')).not.toBeInTheDocument()
    })
  })

  it('renders children when the user is authenticated', async () => {
    useAuthStore.getState().setToken(makeToken(['USER']))

    render(
      <ProtectedRoute>
        <div>Protected content</div>
      </ProtectedRoute>,
    )

    await waitFor(() => {
      expect(screen.getByText('Protected content')).toBeInTheDocument()
    })
  })

  it('does not call router.replace when authenticated', async () => {
    useAuthStore.getState().setToken(makeToken(['USER']))
    const { replace } = useRouter()

    render(
      <ProtectedRoute>
        <div>Protected content</div>
      </ProtectedRoute>,
    )

    await waitFor(() => {
      expect(screen.getByText('Protected content')).toBeInTheDocument()
    })

    expect(replace).not.toHaveBeenCalled()
  })
})

// ---------------------------------------------------------------------------
// RoleRoute
// ---------------------------------------------------------------------------

describe('RoleRoute', () => {
  it('calls router.replace with "/" when user lacks the required role', async () => {
    // Authenticated but only USER, not ADMIN.
    useAuthStore.getState().setToken(makeToken(['USER']))
    const { replace } = useRouter()

    render(
      <RoleRoute role="ADMIN">
        <div>Admin content</div>
      </RoleRoute>,
    )

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith('/')
    })
  })

  it('does not render children when user lacks the required role', async () => {
    useAuthStore.getState().setToken(makeToken(['USER']))

    render(
      <RoleRoute role="ADMIN">
        <div>Admin content</div>
      </RoleRoute>,
    )

    await waitFor(() => {
      expect(screen.queryByText('Admin content')).not.toBeInTheDocument()
    })
  })

  it('renders children when user holds the required role', async () => {
    useAuthStore.getState().setToken(makeToken(['ADMIN']))

    render(
      <RoleRoute role="ADMIN">
        <div>Admin content</div>
      </RoleRoute>,
    )

    await waitFor(() => {
      expect(screen.getByText('Admin content')).toBeInTheDocument()
    })
  })

  it('does not call router.replace when user holds the required role', async () => {
    useAuthStore.getState().setToken(makeToken(['ADMIN']))
    const { replace } = useRouter()

    render(
      <RoleRoute role="ADMIN">
        <div>Admin content</div>
      </RoleRoute>,
    )

    await waitFor(() => {
      expect(screen.getByText('Admin content')).toBeInTheDocument()
    })

    expect(replace).not.toHaveBeenCalled()
  })
})
