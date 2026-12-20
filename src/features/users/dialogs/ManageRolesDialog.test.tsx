import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ManageRolesDialog } from './ManageRolesDialog'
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
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'roles-test',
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

describe('ManageRolesDialog', () => {
  it('disables Save on no-op and sends add/remove in one PATCH', async () => {
    let patchBody: unknown
    server.use(
      http.get('*/api/v1/roles', () => HttpResponse.json(apiResponse({
        content: [
          { id: 1, role_name: 'USER', permissions: [] },
          { id: 2, role_name: 'ADMIN', permissions: [] },
        ],
        page: 0,
        size: 1000,
        totalElements: 2,
        totalPages: 1,
      }))),
      http.patch('*/api/v1/users/2/roles', async ({ request }) => {
        patchBody = await request.json()
        return HttpResponse.json(apiResponse({
          id: 2,
          first_name: 'Casey',
          last_name: 'User',
          username: 'casey',
          email: 'casey@example.com',
          enabled: true,
          account_locked: false,
          roles: [{ id: 2, role_name: 'ADMIN', permissions: [] }],
        }))
      }),
    )

    const onClose = vi.fn()
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    render(
      <QueryClientProvider client={queryClient}>
        <ManageRolesDialog
          open
          onClose={onClose}
          user={{
            id: 2,
            first_name: 'Casey',
            last_name: 'User',
            username: 'casey',
            email: 'casey@example.com',
            enabled: true,
            account_locked: false,
            roles: [{ id: 1, role_name: 'USER', permissions: [] }],
          }}
        />
      </QueryClientProvider>,
    )

    const save = await screen.findByRole('button', { name: 'Save' })
    expect(save).toBeDisabled()
    await userEvent.click(await screen.findByRole('checkbox', { name: 'USER' }))
    await userEvent.click(await screen.findByRole('checkbox', { name: 'ADMIN' }))
    expect(save).toBeEnabled()
    await userEvent.click(save)

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(patchBody).toEqual({ add: [2], remove: [1] })
  })
})
