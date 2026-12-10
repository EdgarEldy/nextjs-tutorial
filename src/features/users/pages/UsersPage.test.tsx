import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import UsersPage from './UsersPage'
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
    sub: 'admin',
    roles: ['ADMIN'],
    permissions: [],
    exp: Math.floor(Date.now() / 1000) + 3600,
    jti: 'rbac-test',
  }
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
  return `${encode({ alg: 'HS256' })}.${encode(payload)}.sig`
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <UsersPage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  useAuthStore.getState().clearToken()
  useAuthStore.getState().setToken(makeToken())
  useAuthStore.getState().setCurrentUser({
    id: 1,
    first_name: 'Admin',
    last_name: 'User',
    username: 'admin',
    email: 'admin@example.com',
    enabled: true,
    account_locked: false,
    roles: [{ id: 1, role_name: 'ADMIN', permissions: [] }],
  })
})

describe('UsersPage', () => {
  it('disables lock and delete for the current account', async () => {
    server.use(http.get('*/api/v1/users', () => HttpResponse.json(apiResponse({
      content: [
        {
          id: 1, first_name: 'Admin', last_name: 'User', username: 'admin',
          email: 'admin@example.com', enabled: true, account_locked: false,
          roles: [{ id: 1, role_name: 'ADMIN', permissions: [] }],
        },
        {
          id: 2, first_name: 'Casey', last_name: 'User', username: 'casey',
          email: 'casey@example.com', enabled: true, account_locked: false,
          roles: [{ id: 2, role_name: 'USER', permissions: [] }],
        },
      ],
      page: 0,
      size: 10,
      totalElements: 2,
      totalPages: 1,
    }))))

    renderPage()

    const adminRow = await screen.findByRole('row', { name: /Admin User/ })
    expect(within(adminRow).getByRole('button', { name: 'Lock admin' })).toBeDisabled()
    expect(within(adminRow).getByRole('button', { name: 'Delete admin' })).toBeDisabled()
    expect(within(adminRow).getByRole('button', { name: 'Edit admin' })).toHaveAttribute('title', 'Edit admin')
    expect(within(adminRow).getByRole('button', { name: 'Manage roles for admin' })).toHaveAttribute('title', 'Manage roles for admin')
    expect(within(adminRow).getByRole('button', { name: 'Lock admin' })).toHaveAttribute('title', 'Lock admin')
    expect(within(adminRow).getByRole('button', { name: 'Delete admin' })).toHaveAttribute('title', 'Delete admin')
  })

  it('keeps a lock dialog open and the row visible after 422', async () => {
    server.use(
      http.get('*/api/v1/users', () => HttpResponse.json(apiResponse({
        content: [{
          id: 2, first_name: 'Casey', last_name: 'User', username: 'casey',
          email: 'casey@example.com', enabled: true, account_locked: false,
          roles: [{ id: 2, role_name: 'USER', permissions: [] }],
        }],
        page: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1,
      }))),
      http.patch('*/api/v1/users/2/lock', () => HttpResponse.json(
        {
          success: false,
          message: 'You cannot lock your own account',
          data: null,
          timestamp: '',
        },
        { status: 422 },
      )),
    )

    renderPage()
    await screen.findByText('Casey User')
    await userEvent.click(screen.getByRole('button', { name: 'Lock casey' }))
    await userEvent.click(screen.getByRole('button', { name: 'Lock account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('You cannot lock your own account')
    expect(screen.getByText('Casey User')).toBeInTheDocument()
  })
})
