import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import {
  deleteUser,
  getUsers,
  lockUser,
  unlockUser,
  updateUserRoles,
} from './users.service'

const server = setupServer()

beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function apiResponse<T>(data: T) {
  return { success: true, message: 'OK', data, timestamp: '' }
}

const user = {
  id: 2,
  first_name: 'Casey',
  last_name: 'User',
  username: 'casey',
  email: 'casey@example.com',
  enabled: true,
  account_locked: false,
  roles: [{ id: 1, role_name: 'USER', permissions: [] }],
}

describe('users service', () => {
  it('fetches paginated users through the authenticated client', async () => {
    server.use(http.get('*/api/v1/users', ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer test-token')
      expect(new URL(request.url).searchParams.get('page')).toBe('0')
      return HttpResponse.json(apiResponse({
        content: [user],
        page: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1,
      }))
    }))

    localStorage.setItem('token', 'test-token')
    await expect(getUsers({ page: 0, size: 10 })).resolves
      .toMatchObject({ content: [user], totalElements: 1 })
  })

  it('sends role changes as one PATCH with a minimal diff', async () => {
    server.use(http.patch('*/api/v1/users/2/roles', async ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer test-token')
      await expect(request.json()).resolves.toEqual({ add: [2], remove: [1] })
      return HttpResponse.json(apiResponse(user))
    }))

    localStorage.setItem('token', 'test-token')
    await expect(updateUserRoles(2, { add: [2], remove: [1] })).resolves
      .toMatchObject({ id: 2 })
  })

  it('supports lock, unlock and delete actions', async () => {
    server.use(
      http.patch('*/api/v1/users/2/lock', () => HttpResponse.json(apiResponse({
        ...user,
        account_locked: true,
      }))),
      http.patch('*/api/v1/users/2/unlock', () => HttpResponse.json(apiResponse({
        ...user,
        account_locked: false,
      }))),
      http.delete('*/api/v1/users/2', () => HttpResponse.json(apiResponse(null))),
    )

    localStorage.setItem('token', 'test-token')
    await expect(lockUser(2)).resolves.toMatchObject({ account_locked: true })
    await expect(unlockUser(2)).resolves.toMatchObject({ account_locked: false })
    await expect(deleteUser(2)).resolves.toBeUndefined()
  })
})
