import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import PermissionsPage from './PermissionsPage'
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
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'permission-page-test',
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

describe('PermissionsPage', () => {
  it('shows 422 delete rejection inline and keeps the permission row', async () => {
    server.use(
      http.get('*/api/v1/permissions', () => HttpResponse.json(apiResponse({
        content: [{ id: 1, resource: 'USER', action: 'READ' }],
        page: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1,
      }))),
      http.delete('*/api/v1/permissions/1', () => HttpResponse.json(
        {
          success: false,
          message: 'Permission is still assigned to a role',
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
        <PermissionsPage />
      </QueryClientProvider>,
    )

    const permissionRow = await screen.findByRole('row', { name: /USER.*READ/ })
    expect(within(permissionRow).getByRole('button', { name: 'Delete USER:READ' })).toHaveAttribute('title', 'Delete USER:READ')
    await userEvent.click(screen.getByRole('button', { name: 'Delete USER:READ' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Permission is still assigned to a role')
    expect(screen.getByText('USER')).toBeInTheDocument()
  })
})
