import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import RolesPage from './RolesPage'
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
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'role-page-test',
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

describe('RolesPage', () => {
  it('shows 422 delete rejection inline and keeps the role row', async () => {
    server.use(
      http.get('*/api/v1/roles', () => HttpResponse.json(apiResponse({
        content: [{ id: 1, role_name: 'ADMIN', permissions: [] }],
        page: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1,
      }))),
      http.delete('*/api/v1/roles/1', () => HttpResponse.json(
        {
          success: false,
          message: 'Role is still assigned to users',
          data: null,
          timestamp: '',
        },
        { status: 422 },
      )),
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
    render(
      <QueryClientProvider client={queryClient}>
        <RolesPage />
      </QueryClientProvider>,
    )

    const roleRow = await screen.findByRole('row', { name: /ADMIN/ })
    expect(within(roleRow).getByRole('button', { name: 'Edit ADMIN' })).toHaveAttribute('title', 'Edit ADMIN')
    expect(within(roleRow).getByRole('button', { name: 'Manage permissions for ADMIN' })).toHaveAttribute('title', 'Manage permissions for ADMIN')
    expect(within(roleRow).getByRole('button', { name: 'Delete ADMIN' })).toHaveAttribute('title', 'Delete ADMIN')
    await userEvent.click(screen.getByRole('button', { name: 'Delete ADMIN' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Role is still assigned to users')
    expect(screen.getByText('ADMIN')).toBeInTheDocument()
  })
})
