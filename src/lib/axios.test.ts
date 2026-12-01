/**
 * Tests for src/lib/axios.ts
 *
 * WHY these tests?
 * They pin the interceptor contract: a 401 via api must clear the session and
 * redirect to /login; publicApi must never redirect; every error status must
 * map to the correct AppError kind. MSW intercepts at the network level so the
 * real Axios instances and their interceptors are exercised without a backend.
 */

import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'
import { api, publicApi } from './axios'

// vi.hoisted ensures mockClearToken is defined before the vi.mock() factory runs.
const mockClearToken = vi.hoisted(() => vi.fn(() => true))

/**
 * Mock the auth store so clearToken() calls can be observed without touching
 * localStorage or triggering real Zustand state.
 */
vi.mock('@/stores/auth.store', () => ({
  useAuthStore: {
    getState: () => ({ clearToken: mockClearToken }),
  },
}))

// jsdom does not allow direct href assignment on the real window.location object.
const mockLocation = { href: '', pathname: '/products', search: '' }
Object.defineProperty(window, 'location', { writable: true, configurable: true, value: mockLocation })

// MSW server intercepts all HTTP at the Node.js level.
const server = setupServer()

// Start MSW without onUnhandledRequest -- MSW v3 handles unmatched requests via
// server.use() per-test; unmatched requests in this suite indicate a missing handler.
beforeAll(() => server.listen())
afterAll(() => server.close())

afterEach(() => {
  server.resetHandlers()
  mockClearToken.mockClear()
  mockLocation.href = ''
  mockLocation.pathname = '/products'
  mockLocation.search = ''
})

/**
 * Builds a minimal ApiResponse error envelope; the mapper reads outer 'message'.
 *
 * @param message - User-facing error message
 * @returns Minimal ApiResponse-shaped object
 */
function errorEnvelope(message: string) {
  return { success: false, message, data: null, timestamp: '' }
}

// ---------------------------------------------------------------------------
// Case 1: 401 on api clears session and redirects
// ---------------------------------------------------------------------------

describe('api interceptor: 401 from a protected endpoint', () => {
  it('calls clearToken and redirects to /login with returnUrl', async () => {
    server.use(
      http.get('*/api/v1/products', () =>
        HttpResponse.json(errorEnvelope('Unauthorized'), { status: 401 }),
      ),
    )

    await expect(api.get('/products')).rejects.toMatchObject({
      kind: 'UNAUTHENTICATED',
      status: 401,
    })

    expect(mockClearToken).toHaveBeenCalledOnce()
    // The redirect must carry returnUrl so the login page can send the user back.
    expect(mockLocation.href).toMatch(/^\/login\?returnUrl=/)
  })
})

// ---------------------------------------------------------------------------
// Case 2: 401 from publicApi never redirects (login form inline error)
// ---------------------------------------------------------------------------

describe('publicApi interceptor: 401 from POST /auth/login', () => {
  it('rejects with UNAUTHENTICATED without calling clearToken or redirecting', async () => {
    server.use(
      http.post('*/api/v1/auth/login', () =>
        HttpResponse.json(errorEnvelope('Bad credentials'), { status: 401 }),
      ),
    )

    await expect(publicApi.post('/auth/login', {})).rejects.toMatchObject({
      kind: 'UNAUTHENTICATED',
      status: 401,
    })

    expect(mockClearToken).not.toHaveBeenCalled()
    expect(mockLocation.href).toBe('')
  })
})

// ---------------------------------------------------------------------------
// Case 3: 403 via api rejects with FORBIDDEN, no redirect
// ---------------------------------------------------------------------------

describe('api interceptor: 403 FORBIDDEN', () => {
  it('rejects with kind FORBIDDEN and does not redirect', async () => {
    server.use(
      http.get('*/api/v1/products', () =>
        HttpResponse.json(errorEnvelope('Forbidden'), { status: 403 }),
      ),
    )

    await expect(api.get('/products')).rejects.toMatchObject({ kind: 'FORBIDDEN', status: 403 })

    expect(mockClearToken).not.toHaveBeenCalled()
    expect(mockLocation.href).toBe('')
  })
})

// ---------------------------------------------------------------------------
// Case 4: 404 rejects with NOT_FOUND
// ---------------------------------------------------------------------------

describe('api interceptor: 404 NOT_FOUND', () => {
  it('rejects with kind NOT_FOUND', async () => {
    server.use(
      http.get('*/api/v1/products/999', () =>
        HttpResponse.json(errorEnvelope('Product not found'), { status: 404 }),
      ),
    )

    await expect(api.get('/products/999')).rejects.toMatchObject({ kind: 'NOT_FOUND', status: 404 })
  })
})

// ---------------------------------------------------------------------------
// Case 5: 500 rejects with SERVER
// ---------------------------------------------------------------------------

describe('api interceptor: 500 SERVER error', () => {
  it('rejects with kind SERVER', async () => {
    server.use(
      http.get('*/api/v1/products', () =>
        HttpResponse.json(errorEnvelope('Internal server error'), { status: 500 }),
      ),
    )

    await expect(api.get('/products')).rejects.toMatchObject({ kind: 'SERVER', status: 500 })
  })
})

// ---------------------------------------------------------------------------
// Case 6: network failure rejects with NETWORK and status 0
// ---------------------------------------------------------------------------

describe('api interceptor: network error', () => {
  it('rejects with kind NETWORK and status 0 when the server is unreachable', async () => {
    server.use(
      // HttpResponse.error() simulates a connection failure (no response object).
      http.get('*/api/v1/products', () => HttpResponse.error()),
    )

    await expect(api.get('/products')).rejects.toMatchObject({ kind: 'NETWORK', status: 0 })
  })
})

// ---------------------------------------------------------------------------
// Case 7: publicApi on any 401 never redirects
// ---------------------------------------------------------------------------

describe('publicApi interceptor: 401 for any endpoint', () => {
  it('rejects with UNAUTHENTICATED without redirecting', async () => {
    server.use(
      http.post('*/api/v1/auth/register', () =>
        HttpResponse.json(errorEnvelope('Unauthorized'), { status: 401 }),
      ),
    )

    await expect(publicApi.post('/auth/register', {})).rejects.toMatchObject({
      kind: 'UNAUTHENTICATED',
      status: 401,
    })

    expect(mockClearToken).not.toHaveBeenCalled()
    expect(mockLocation.href).toBe('')
  })
})
