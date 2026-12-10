import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { createPermission, deletePermission, getPermissions } from './permissions.service'

const server = setupServer()

beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function apiResponse<T>(data: T) {
  return { success: true, message: 'OK', data, timestamp: '' }
}

describe('permissions service', () => {
  it('fetches permissions and creates one with snake-free contract fields', async () => {
    server.use(
      http.get('*/api/v1/permissions', () => HttpResponse.json(apiResponse({
        content: [{ id: 1, resource: 'USER', action: 'READ' }],
        page: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1,
      }))),
      http.post('*/api/v1/permissions', async ({ request }) => {
        await expect(request.json()).resolves.toEqual({ resource: 'ORDER', action: 'WRITE' })
        return HttpResponse.json(apiResponse({ id: 2, resource: 'ORDER', action: 'WRITE' }))
      }),
    )

    localStorage.setItem('token', 'test-token')
    await expect(getPermissions({ page: 0, size: 10 })).resolves
      .toMatchObject({ content: [{ resource: 'USER', action: 'READ' }] })
    await expect(createPermission({ resource: 'ORDER', action: 'WRITE' })).resolves
      .toMatchObject({ id: 2 })
  })

  it('deletes a permission through the authenticated client', async () => {
    server.use(http.delete('*/api/v1/permissions/1', ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer test-token')
      return HttpResponse.json(apiResponse(null))
    }))

    localStorage.setItem('token', 'test-token')
    await expect(deletePermission(1)).resolves.toBeUndefined()
  })
})
