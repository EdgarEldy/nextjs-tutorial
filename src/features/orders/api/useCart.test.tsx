import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { ReactNode } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  useAddCartItemMutation,
  useCart,
  useClearCartMutation,
  useRemoveCartItemMutation,
  useUpdateCartItemMutation,
} from './useCart'
import { useAuthStore } from '@/stores/auth.store'

const server = setupServer()

beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function apiResponse<T>(data: T) {
  return { success: true, message: 'OK', data, timestamp: '' }
}

function cart(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    items: [{ id: 1, product_id: 2, product_name: 'Widget', unit_price: 9.99, quantity: 2, subtotal: 19.98 }],
    total: 19.98,
    ...overrides,
  }
}

function makeToken(): string {
  const payload = {
    sub: 'admin', roles: ['ADMIN'], permissions: [],
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'cart-test',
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

describe('useCart', () => {
  it('fetches the current cart with the authenticated client', async () => {
    server.use(http.get('*/api/v1/cart', () => HttpResponse.json(apiResponse(cart()))))

    const { result } = renderHook(() => useCart(), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.total).toBe(19.98)
  })

  it('surfaces a cart request failure', async () => {
    server.use(http.get('*/api/v1/cart', () => HttpResponse.json(
      { success: false, message: 'Server error', data: null, timestamp: '' },
      { status: 500 },
    )))

    const { result } = renderHook(() => useCart(), { wrapper })

    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})

describe('cart mutations', () => {
  it('adds a cart item with the authenticated client', async () => {
    server.use(http.post('*/api/v1/cart/items', () => HttpResponse.json(apiResponse(cart({ total: 29.97 })))))

    const { result } = renderHook(() => useAddCartItemMutation(), { wrapper })
    result.current.mutate({ product_id: 2, quantity: 1 })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.value.total).toBe(29.97)
  })

  it('updates a cart item quantity with the authenticated client', async () => {
    server.use(http.patch('*/api/v1/cart/items/1', async ({ request }) => {
      await expect(request.json()).resolves.toEqual({ quantity: 5 })
      return HttpResponse.json(apiResponse(cart({ total: 49.95 })))
    }))

    const { result } = renderHook(() => useUpdateCartItemMutation(), { wrapper })
    result.current.mutate({ itemId: 1, request: { quantity: 5 } })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.value.total).toBe(49.95)
  })

  it('removes a cart item with the authenticated client', async () => {
    server.use(http.delete('*/api/v1/cart/items/1', () => HttpResponse.json(apiResponse(cart({ items: [], total: 0 })))))

    const { result } = renderHook(() => useRemoveCartItemMutation(), { wrapper })
    result.current.mutate(1)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.value.items).toEqual([])
  })

  it('clears the cart with the authenticated client', async () => {
    server.use(http.delete('*/api/v1/cart', () => HttpResponse.json(apiResponse(cart({ items: [], total: 0 })))))

    const { result } = renderHook(() => useClearCartMutation(), { wrapper })
    result.current.mutate()

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.value.total).toBe(0)
  })
})
