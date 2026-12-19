import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { ReactNode } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  useCreateCustomerMutation,
  useDeleteCustomerMutation,
  useUpdateCustomerMutation,
} from './useCustomerMutations'
import { useAuthStore } from '@/stores/auth.store'

const server = setupServer()

beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function apiResponse<T>(data: T) {
  return { success: true, message: 'OK', data, timestamp: '' }
}

function customer(overrides: Record<string, unknown> = {}) {
  return {
    id: 10, first_name: 'Grace', last_name: 'Hopper', telephone: '+1 222 333 444',
    email: 'grace@example.com', address: '1 Compiler St', products: [], total: 0,
    ...overrides,
  }
}

function makeToken(): string {
  const payload = {
    sub: 'admin', roles: ['ADMIN'], permissions: [],
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'customer-mutations-test',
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

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}

describe('customer mutations', () => {
  it('creates a customer with the authenticated client', async () => {
    server.use(http.post('*/api/v1/customers', async ({ request }) => {
      expect(request.headers.get('authorization')).toBe(`Bearer ${useAuthStore.getState().token}`)
      await expect(request.json()).resolves.toEqual({
        first_name: 'Grace', last_name: 'Hopper', telephone: '+1 222 333 444',
        email: 'grace@example.com', address: '1 Compiler St',
      })
      return HttpResponse.json(apiResponse(customer()))
    }))

    const { result } = renderHook(() => useCreateCustomerMutation(), { wrapper })
    result.current.mutate({
      first_name: 'Grace', last_name: 'Hopper', telephone: '+1 222 333 444',
      email: 'grace@example.com', address: '1 Compiler St',
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.value.first_name).toBe('Grace')
  })

  it('surfaces a 422 duplicate-email rejection as a BUSINESS_RULE error', async () => {
    server.use(http.post('*/api/v1/customers', () => HttpResponse.json(
      { success: false, message: 'Email is already in use', data: null, timestamp: '' },
      { status: 422 },
    )))

    const { result } = renderHook(() => useCreateCustomerMutation(), { wrapper })
    result.current.mutate({
      first_name: 'Grace', last_name: 'Hopper', telephone: '+1 222 333 444',
      email: 'grace@example.com', address: '1 Compiler St',
    })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error).toMatchObject({ kind: 'BUSINESS_RULE', message: 'Email is already in use' })
  })

  it('updates a customer with the authenticated client', async () => {
    server.use(http.put('*/api/v1/customers/10', async ({ request }) => {
      await expect(request.json()).resolves.toMatchObject({ address: '2 Compiler St' })
      return HttpResponse.json(apiResponse(customer({ address: '2 Compiler St' })))
    }))

    const { result } = renderHook(() => useUpdateCustomerMutation(), { wrapper })
    result.current.mutate({
      id: 10,
      request: {
        first_name: 'Grace', last_name: 'Hopper', telephone: '+1 222 333 444',
        email: 'grace@example.com', address: '2 Compiler St',
      },
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.value.address).toBe('2 Compiler St')
  })

  it('deletes a customer with the authenticated client', async () => {
    server.use(http.delete('*/api/v1/customers/10', () => HttpResponse.json(apiResponse(null))))

    const { result } = renderHook(() => useDeleteCustomerMutation(), { wrapper })
    result.current.mutate(10)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.value).toBe(10)
  })
})
