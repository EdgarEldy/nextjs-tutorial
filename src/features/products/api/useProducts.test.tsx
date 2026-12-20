import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { ReactNode } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { useProduct, useProducts } from './useProducts'
import { useAuthStore } from '@/stores/auth.store'

const server = setupServer()

beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function apiResponse<T>(data: T) {
  return { success: true, message: 'OK', data, timestamp: '' }
}

function product(overrides: Record<string, unknown> = {}) {
  return {
    id: 1, product_name: 'Wireless Mouse', unit_price: 29.99, description: 'Compact mouse',
    active: true, category_id: 2, category_name: 'Accessories', images: [],
    ...overrides,
  }
}

function makeToken(): string {
  const payload = {
    sub: 'admin', roles: ['ADMIN'], permissions: [],
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'use-products-test',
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
    defaultOptions: { queries: { retry: false } },
  })
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}

describe('useProducts', () => {
  it('is pending while the filtered product request is in flight', () => {
    server.use(http.get('*/api/v1/products', () => new Promise<never>(() => undefined)))

    const { result } = renderHook(
      () => useProducts({ page: 0, size: 10, categoryId: 2, productName: 'Mouse' }),
      { wrapper },
    )

    expect(result.current.isPending).toBe(true)
  })

  it('forwards filter params and resolves with the page response', async () => {
    let capturedUrl = ''
    server.use(http.get('*/api/v1/products', ({ request }) => {
      capturedUrl = request.url
      return HttpResponse.json(apiResponse({
        content: [product()], page: 1, size: 5, totalElements: 1, totalPages: 1,
      }))
    }))

    const { result } = renderHook(
      () => useProducts({
        page: 1, size: 5, categoryId: 2, productName: 'Mouse', minPrice: 10, maxPrice: 40,
      }),
      { wrapper },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(capturedUrl).toContain('categoryId=2')
    expect(capturedUrl).toContain('productName=Mouse')
    expect(capturedUrl).toContain('minPrice=10')
    expect(capturedUrl).toContain('maxPrice=40')
    expect(result.current.data?.content[0]?.product_name).toBe('Wireless Mouse')
  })

  it('exposes an error for a failed collection request', async () => {
    server.use(http.get('*/api/v1/products', () => HttpResponse.json(
      { success: false, message: 'Server error', data: null, timestamp: '' },
      { status: 500 },
    )))

    const { result } = renderHook(
      () => useProducts({ page: 0, size: 10 }),
      { wrapper },
    )

    await waitFor(() => expect(result.current.isError).toBe(true))
  })

  it('uses a separate cache entry per session by scoping the query key to jti', async () => {
    server.use(http.get('*/api/v1/products', () => HttpResponse.json(apiResponse({
      content: [product()], page: 0, size: 10, totalElements: 1, totalPages: 1,
    }))))
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const localWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )

    const { result } = renderHook(() => useProducts({ page: 0, size: 10 }), { wrapper: localWrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    const cachedQueries = queryClient.getQueryCache().findAll({ queryKey: ['products'] })
    expect(cachedQueries).toHaveLength(1)
    expect(cachedQueries[0]?.queryKey).toContain('use-products-test')
  })
})

describe('useProduct', () => {
  it('does not fetch for a non-positive id', () => {
    const { result } = renderHook(() => useProduct(0), { wrapper })

    expect(result.current.fetchStatus).toBe('idle')
  })

  it('returns product detail data for a valid id', async () => {
    server.use(http.get('*/api/v1/products/1', () => HttpResponse.json(apiResponse(product()))))

    const { result } = renderHook(() => useProduct(1), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.product_name).toBe('Wireless Mouse')
  })

  it('exposes an error for a failed detail request', async () => {
    server.use(http.get('*/api/v1/products/1', () => HttpResponse.json(
      { success: false, message: 'Product not found', data: null, timestamp: '' },
      { status: 404 },
    )))

    const { result } = renderHook(() => useProduct(1), { wrapper })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error).toMatchObject({ kind: 'NOT_FOUND', message: 'Product not found' })
  })
})
