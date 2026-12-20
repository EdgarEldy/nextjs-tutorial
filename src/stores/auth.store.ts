/**
 * Authentication store (Zustand).
 *
 * WHY Zustand for auth state?
 * The auth session (token, roles, permissions) is "client-only" state -- it
 * does not live on the server and does not need TanStack Query's caching or
 * refetching logic. Zustand gives us a reactive, type-safe store with no
 * boilerplate. Any component that calls useAuthStore() will re-render when
 * the token or currentUser changes, so a login from one component is
 * immediately reflected everywhere.
 *
 * WHY not React Context?
 * Context triggers a re-render in every consumer on any state change.
 * Zustand subscriptions are selector-based: a component only re-renders when
 * the specific slice it selected changes.
 *
 * Session lifecycle:
 * 1. App start  -> AppProviders reads localStorage and calls setToken().
 * 2. Login      -> auth.service calls setToken() with the returned JWT.
 * 3. 401 error  -> axios interceptor calls clearToken() and redirects.
 * 4. Logout     -> auth.service calls POST /auth/logout then clearToken().
 */

import { create } from 'zustand'
import { decodeJwt, isTokenValid } from '@/lib/jwt'
import type { JwtClaims } from '@/lib/jwt'
import type { RoleResponse } from '@/types/api'

/** Shape of the authenticated user, loaded from GET /auth/me after login. */
export interface CurrentUser {
  id: number
  first_name: string
  last_name: string
  username: string
  email: string
  enabled: boolean
  account_locked: boolean
  roles: RoleResponse[]
}

/** Full shape of the auth store -- state fields plus actions. */
export interface AuthState {
  /** Raw JWT string stored in localStorage, or null when logged out. */
  token: string | null
  /**
   * Decoded payload from the JWT (sub, roles, permissions, exp, jti).
   * null when no valid token is present.
   */
  claims: JwtClaims | null
  /**
   * Uppercase role names extracted from the JWT claims, e.g. ['ADMIN'].
   * Derived from claims.roles so the UI never parses the JWT itself.
   */
  roles: string[]
  /**
   * RESOURCE:ACTION permission strings from the JWT claims,
   * e.g. ['PRODUCT:READ', 'PRODUCT:WRITE'].
   */
  permissions: string[]
  /** True when a non-expired token is present. */
  isAuthenticated: boolean
  /** True when the roles array contains 'ADMIN'. */
  isAdmin: boolean
  /**
   * Profile data loaded from GET /auth/me right after login.
   * null until the first successful login or session restore.
   */
  currentUser: CurrentUser | null

  /**
   * Store a new JWT and derive all computed fields (claims, roles, etc.).
   * Called by auth.service after a successful login or token refresh.
   *
   * @param token - Raw JWT string from AuthResponse.access_token
   */
  setToken: (token: string) => boolean

  /**
   * Remove the token and reset all auth state.
   * Called on logout or when the Axios interceptor detects a 401.
   * Clears localStorage so a page reload does not restore the session.
   */
  clearToken: (expectedToken?: string) => boolean

  /**
   * Store the user profile loaded from GET /auth/me.
   * Separated from setToken because the HTTP call is async and may fail.
   *
   * @param user - UserResponse from the /auth/me endpoint
   */
  setCurrentUser: (user: CurrentUser) => void
}

/** localStorage key for the JWT. Using a constant avoids string typos. */
const TOKEN_KEY = 'token'

/**
 * Initial empty auth state used both for the store default and for clearToken.
 * Extracting it avoids repeating the shape in two places.
 */
const emptyState = {
  token: null,
  claims: null,
  roles: [] as string[],
  permissions: [] as string[],
  isAuthenticated: false,
  isAdmin: false,
  currentUser: null,
}

/**
 * Zustand auth store.
 *
 * Access it via the useAuth hook (src/hooks/useAuth.ts) so components stay
 * decoupled from the store implementation. Direct usage of useAuthStore is
 * fine in hooks and non-React contexts (e.g. the Axios interceptor).
 *
 * @returns The Zustand auth store with state and action methods
 */
export const useAuthStore = create<AuthState>((set) => ({
  ...emptyState,

  setToken: (token: string) => {
    const claims = decodeJwt(token)
    if (!claims || !isTokenValid(claims)) {
      localStorage.removeItem(TOKEN_KEY)
      set(emptyState)
      window.dispatchEvent(new CustomEvent('shopadmin:session-cleared'))
      return false
    }

    const previousJti = useAuthStore.getState().claims?.jti
    if (previousJti && previousJti !== claims.jti) {
      window.dispatchEvent(new CustomEvent('shopadmin:session-changed'))
    }

    localStorage.setItem(TOKEN_KEY, token)
    set({
      token,
      claims,
      roles: claims.roles,
      permissions: claims.permissions,
      isAuthenticated: true,
      isAdmin: claims.roles.includes('ADMIN'),
    })
    return true
  },

  clearToken: (expectedToken?: string) => {
    if (expectedToken) {
      const activeToken = localStorage.getItem(TOKEN_KEY) ?? useAuthStore.getState().token
      if (activeToken !== expectedToken) return false
    }

    localStorage.removeItem(TOKEN_KEY)
    set(emptyState)
    window.dispatchEvent(new CustomEvent('shopadmin:session-cleared'))
    return true
  },

  setCurrentUser: (user: CurrentUser) => {
    set({ currentUser: user })
  },
}))
