import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import {
  activateAccount,
  forgotPassword,
  getCurrentUser,
  login,
  logout,
  register,
  resetPassword,
  updateProfile,
} from './auth.service'

const server = setupServer()

beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function apiResponse<T>(data: T) {
  return { success: true, message: 'OK', data, timestamp: '' }
}

describe('auth service', () => {
  it('sends login through publicApi without authorization', async () => {
    server.use(http.post('*/api/v1/auth/login', ({ request }) => {
      expect(request.headers.get('authorization')).toBeNull()
      return HttpResponse.json(apiResponse({
        access_token: 'token',
        token_type: 'Bearer',
        refresh_token: 'refresh',
        expires_in: 3600,
      }))
    }))

    await expect(login({ email: 'admin@example.com', password: 'Admin1234#' })).resolves
      .toMatchObject({ access_token: 'token' })
  })

  it('registers and activates accounts through publicApi', async () => {
    const user = { id: 1, first_name: 'Admin', last_name: 'User', username: 'admin',
      email: 'admin@example.com', enabled: true, account_locked: false, roles: [] }
    server.use(
      http.post('*/api/v1/auth/register', () => HttpResponse.json(apiResponse(user))),
      http.post('*/api/v1/auth/activate-account', () => HttpResponse.json(apiResponse({ ...user, enabled: true }))),
    )

    await expect(register({
      first_name: 'Admin', last_name: 'User', username: 'admin',
      email: 'admin@example.com', password: 'Admin1234#', confirm_password: 'Admin1234#',
    })).resolves.toEqual(user)
    await expect(activateAccount({ email: 'admin@example.com', activation_code: '123456' }))
      .resolves.toMatchObject({ enabled: true })
  })

  it('starts logout with the supplied bearer token', async () => {
    server.use(http.post('*/api/v1/auth/logout', ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer test-token')
      return HttpResponse.json(apiResponse(null))
    }))

    await expect(logout('test-token')).resolves.toBeUndefined()
  })

  it('fetches and updates the authenticated profile', async () => {
    const user = { id: 1, first_name: 'Admin', last_name: 'User', username: 'admin',
      email: 'admin@example.com', enabled: true, account_locked: false, roles: [] }
    server.use(
      http.get('*/api/v1/auth/me', () => HttpResponse.json(apiResponse(user))),
      http.put('*/api/v1/users/1', () => HttpResponse.json(apiResponse({ ...user, username: 'updated' }))),
    )

    await expect(getCurrentUser()).resolves.toEqual(user)
    await expect(updateProfile(1, { username: 'updated' })).resolves
      .toMatchObject({ username: 'updated' })
  })

  it('forgets passwords neutrally and sends reset token as a query parameter', async () => {
    vi.clearAllMocks()
    server.use(
      http.post('*/api/v1/auth/forgot-password', () => HttpResponse.json(apiResponse(null))),
      http.post('*/api/v1/auth/reset-password', ({ request }) => {
        expect(new URL(request.url).searchParams.get('token')).toBe('reset-token')
        return HttpResponse.json(apiResponse(null))
      }),
    )

    await expect(forgotPassword({ email: 'unknown@example.com' })).resolves.toBeUndefined()
    await expect(resetPassword('reset-token', {
      new_password: 'NewPassword1#',
      confirm_password: 'NewPassword1#',
    })).resolves.toBeUndefined()
  })
})
