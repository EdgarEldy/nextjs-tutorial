import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { getRoles, updateRolePermissions } from './roles.service'

const server = setupServer()

beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function apiResponse<T>(data: T) {
  return { success: true, message: 'OK', data, timestamp: '' }
}

describe('roles service', () => {
  it('fetches roles through the authenticated client', async () => {
    server.use(http.get('*/api/v1/roles', ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer test-token')
      return HttpResponse.json(apiResponse({
        content: [{ id: 1, role_name: 'ADMIN', permissions: [] }],
        page: 0,
        size: 1000,
        totalElements: 1,
        totalPages: 1,
      }))
    }))

    localStorage.setItem('token', 'test-token')
    await expect(getRoles({ page: 0, size: 1000 })).resolves
      .toMatchObject({ content: [{ role_name: 'ADMIN' }] })
  })

  it('sends permission changes as one PATCH with a minimal diff', async () => {
    server.use(http.patch('*/api/v1/roles/1/permissions', async ({ request }) => {
      await expect(request.json()).resolves.toEqual({ add: [3], remove: [2] })
      return HttpResponse.json(apiResponse({
        id: 1,
        role_name: 'ADMIN',
        permissions: [{ id: 3, resource: 'USER', action: 'READ' }],
      }))
    }))

    localStorage.setItem('token', 'test-token')
    await expect(updateRolePermissions(1, { add: [3], remove: [2] })).resolves
      .toMatchObject({ id: 1, role_name: 'ADMIN' })
  })
})
