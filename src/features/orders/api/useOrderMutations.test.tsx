import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { ReactNode } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  useCheckoutOrderMutation,
  useDeleteOrderMutation,
  useUpdateOrderMutation,
  useUpdateOrderStatusMutation,
} from './useOrderMutations'
import { useAuthStore } from '@/stores/auth.store'

const server = setupServer()

beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function apiResponse<T>(data: T) {
  return { success: true, message: 'OK', data, timestamp: '' }
}

function order(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    order_number: 'ORD-1',
    status: 'PENDING',
    customer: {
      id: 9, first_name: 'Ada', last_name: 'Lovelace', telephone: '+1 234 567 890',
      email: 'ada@example.com', address: '1 Analytical Engine Way',
    },
    product: { id: 2, product_name: 'Widget', unit_price: 9.99, description: '', active: true, category_id: 1, category_name: 'Gadgets', images: [] },
    quantity: 2,
    total_amount: 19.98,
    items: [],
    ...overrides,
  }
}

function makeToken(): string {
  const payload = {
    sub: 'admin', roles: ['ADMIN'], permissions: [],
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'order-mutations-test',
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

describe('order mutations', () => {
  it('checks out the current cart with no request body and returns the server total_amount', async () => {
    server.use(http.post('*/api/v1/orders', async ({ request }) => {
      expect(await request.text()).toBe('')
      return HttpResponse.json(apiResponse(order({ total_amount: 19.98 })))
    }))

    const { result } = renderHook(() => useCheckoutOrderMutation(), { wrapper })
    result.current.mutate()

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.value.total_amount).toBe(19.98)
  })

  it('updates an order directly (admin edit) with the authenticated client', async () => {
    server.use(http.put('*/api/v1/orders/1', async ({ request }) => {
      await expect(request.json()).resolves.toEqual({ customer_id: 9, product_id: 2, quantity: 3 })
      return HttpResponse.json(apiResponse(order({ quantity: 3, total_amount: 29.97 })))
    }))

    const { result } = renderHook(() => useUpdateOrderMutation(), { wrapper })
    result.current.mutate({ id: 1, request: { customer_id: 9, product_id: 2, quantity: 3 } })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.value.quantity).toBe(3)
  })

  it('updates an order status with the authenticated client', async () => {
    server.use(http.patch('*/api/v1/orders/1/status', async ({ request }) => {
      await expect(request.json()).resolves.toEqual({ status: 'CANCELLED' })
      return HttpResponse.json(apiResponse(order({ status: 'CANCELLED' })))
    }))

    const { result } = renderHook(() => useUpdateOrderStatusMutation(), { wrapper })
    result.current.mutate({ id: 1, request: { status: 'CANCELLED' } })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.value.status).toBe('CANCELLED')
  })

  it('deletes an order with the authenticated client', async () => {
    server.use(http.delete('*/api/v1/orders/1', () => HttpResponse.json(apiResponse(null))))

    const { result } = renderHook(() => useDeleteOrderMutation(), { wrapper })
    result.current.mutate(1)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.value).toBe(1)
  })

  it('rejects checkout with a BUSINESS_RULE AppError for an empty cart', async () => {
    server.use(http.post('*/api/v1/orders', () => HttpResponse.json(
      { success: false, message: 'Cart is empty', data: { title: 'Business rule', status: 422, detail: 'Cart is empty', instance: '/api/v1/orders' }, timestamp: '' },
      { status: 422 },
    )))

    const { result } = renderHook(() => useCheckoutOrderMutation(), { wrapper })
    result.current.mutate()

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error).toMatchObject({ kind: 'BUSINESS_RULE', message: 'Cart is empty' })
  })
})
