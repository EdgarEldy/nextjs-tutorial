import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ManagePermissionsDialog } from './ManagePermissionsDialog'
import { useAuthStore } from '@/stores/auth.store'

const server = setupServer()

beforeAll(() => server.listen())
afterEach(() => {
  server.resetHandlers()
  cleanup()
})
afterAll(() => server.close())

function apiResponse<T>(data: T) {
  return { success: true, message: 'OK', data, timestamp: '' }
}

function makeToken(): string {
  const payload = {
    sub: 'admin', roles: ['ADMIN'], permissions: [],
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'permissions-test',
  }
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
  return `${encode({ alg: 'HS256' })}.${encode(payload)}.sig`
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  useAuthStore.getState().clearToken()
  useAuthStore.getState().setToken(makeToken())
})

describe('ManagePermissionsDialog', () => {
  it('disables Save on no-op and sends add/remove in one PATCH', async () => {
    let patchBody: unknown
    server.use(
      http.get('*/api/v1/permissions', () => HttpResponse.json(apiResponse({
        content: [
          { id: 1, resource: 'USER', action: 'READ' },
          { id: 2, resource: 'ORDER', action: 'WRITE' },
        ],
        page: 0,
        size: 1000,
        totalElements: 2,
        totalPages: 1,
      }))),
      http.patch('*/api/v1/roles/1/permissions', async ({ request }) => {
        patchBody = await request.json()
        return HttpResponse.json(apiResponse({
          id: 1,
          role_name: 'ADMIN',
          permissions: [{ id: 2, resource: 'ORDER', action: 'WRITE' }],
        }))
      }),
    )

    const onClose = vi.fn()
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    render(
      <QueryClientProvider client={queryClient}>
        <ManagePermissionsDialog
          open
          onClose={onClose}
          role={{
            id: 1,
            role_name: 'ADMIN',
            permissions: [{ id: 1, resource: 'USER', action: 'READ' }],
          }}
        />
      </QueryClientProvider>,
    )

    const save = await screen.findByRole('button', { name: 'Save' })
    expect(save).toBeDisabled()
    await userEvent.click(await screen.findByRole('checkbox', { name: 'USER:READ' }))
    await userEvent.click(await screen.findByRole('checkbox', { name: 'ORDER:WRITE' }))
    expect(save).toBeEnabled()
    await userEvent.click(save)

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(patchBody).toEqual({ add: [2], remove: [1] })
  })
})
