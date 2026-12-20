import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { ReactNode } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  useCreateProductMutation,
  useDeleteProductMutation,
  useUpdateProductMutation,
} from './useProductMutations'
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
    id: 10, product_name: 'Keyboard', unit_price: 29.99, description: '',
    active: true, category_id: 1, category_name: 'Electronics', images: [],
    ...overrides,
  }
}

function makeToken(): string {
  const payload = {
    sub: 'admin', roles: ['ADMIN'], permissions: [],
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'product-mutations-test',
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

describe('product mutations', () => {
  it('creates a product with the authenticated client', async () => {
    server.use(http.post('*/api/v1/products', async ({ request }) => {
      expect(request.headers.get('authorization')).toBe(`Bearer ${useAuthStore.getState().token}`)
      await expect(request.json()).resolves.toEqual({
        category_id: 1, product_name: 'Keyboard', unit_price: 29.99,
      })
      return HttpResponse.json(apiResponse(product()))
    }))

    const { result } = renderHook(() => useCreateProductMutation(), { wrapper })
    result.current.mutate({ category_id: 1, product_name: 'Keyboard', unit_price: 29.99 })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.value.product_name).toBe('Keyboard')
  })

  it('surfaces a 404 creation rejection as a NOT_FOUND error when the category is missing', async () => {
    server.use(http.post('*/api/v1/products', () => HttpResponse.json(
      { success: false, message: 'Category not found', data: null, timestamp: '' },
      { status: 404 },
    )))

    const { result } = renderHook(() => useCreateProductMutation(), { wrapper })
    result.current.mutate({ category_id: 999, product_name: 'Ghost', unit_price: 1 })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error).toMatchObject({ kind: 'NOT_FOUND', message: 'Category not found' })
  })

  it('updates a product with the authenticated client', async () => {
    server.use(http.put('*/api/v1/products/10', async ({ request }) => {
      await expect(request.json()).resolves.toEqual({
        category_id: 1, product_name: 'Mechanical keyboard', unit_price: 39.99,
      })
      return HttpResponse.json(apiResponse(product({ product_name: 'Mechanical keyboard', unit_price: 39.99 })))
    }))

    const { result } = renderHook(() => useUpdateProductMutation(), { wrapper })
    result.current.mutate({
      id: 10,
      request: { category_id: 1, product_name: 'Mechanical keyboard', unit_price: 39.99 },
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.value.product_name).toBe('Mechanical keyboard')
  })

  it('surfaces a 409 update rejection as a CONFLICT error', async () => {
    server.use(http.put('*/api/v1/products/10', () => HttpResponse.json(
      { success: false, message: 'Product was modified by someone else', data: null, timestamp: '' },
      { status: 409 },
    )))

    const { result } = renderHook(() => useUpdateProductMutation(), { wrapper })
    result.current.mutate({ id: 10, request: { category_id: 1, product_name: 'Keyboard', unit_price: 29.99 } })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error).toMatchObject({
      kind: 'CONFLICT',
      message: 'Product was modified by someone else',
    })
  })

  it('deletes a product with the authenticated client', async () => {
    server.use(http.delete('*/api/v1/products/10', () => HttpResponse.json(apiResponse(null))))

    const { result } = renderHook(() => useDeleteProductMutation(), { wrapper })
    result.current.mutate(10)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.value).toBe(10)
  })

  it('surfaces a failed deletion as an error', async () => {
    server.use(http.delete('*/api/v1/products/10', () => HttpResponse.json(
      { success: false, message: 'Unable to delete this product', data: null, timestamp: '' },
      { status: 500 },
    )))

    const { result } = renderHook(() => useDeleteProductMutation(), { wrapper })
    result.current.mutate(10)

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error).toMatchObject({ message: 'Unable to delete this product' })
  })
})
