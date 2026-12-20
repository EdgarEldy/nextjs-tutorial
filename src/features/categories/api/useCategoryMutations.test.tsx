import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { ReactNode } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  useCreateCategoryMutation,
  useDeleteCategoryMutation,
  useUpdateCategoryMutation,
} from './useCategoryMutations'
import { useAuthStore } from '@/stores/auth.store'

const server = setupServer()

beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function apiResponse<T>(data: T) {
  return { success: true, message: 'OK', data, timestamp: '' }
}

function makeToken(): string {
  const payload = {
    sub: 'admin', roles: ['ADMIN'], permissions: [],
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'category-mutations-test',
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

describe('category mutations', () => {
  it('creates a category with the authenticated client', async () => {
    server.use(http.post('*/api/v1/categories', async ({ request }) => {
      expect(request.headers.get('authorization')).toBe(`Bearer ${useAuthStore.getState().token}`)
      await expect(request.json()).resolves.toEqual({ category_name: 'Garden' })
      return HttpResponse.json(apiResponse({
        id: 10, category_name: 'Garden', created_at: '', updated_at: '', products: [],
      }))
    }))

    const { result } = renderHook(() => useCreateCategoryMutation(), { wrapper })
    result.current.mutate({ category_name: 'Garden' })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.value.category_name).toBe('Garden')
  })

  it('updates a category with the authenticated client', async () => {
    server.use(http.put('*/api/v1/categories/10', async ({ request }) => {
      await expect(request.json()).resolves.toEqual({ category_name: 'Outdoor' })
      return HttpResponse.json(apiResponse({
        id: 10, category_name: 'Outdoor', created_at: '', updated_at: '', products: [],
      }))
    }))

    const { result } = renderHook(() => useUpdateCategoryMutation(), { wrapper })
    result.current.mutate({ id: 10, request: { category_name: 'Outdoor' } })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.value.category_name).toBe('Outdoor')
  })

  it('surfaces a 422 delete rejection as a BUSINESS_RULE error', async () => {
    server.use(http.delete('*/api/v1/categories/10', () => HttpResponse.json(
      { success: false, message: 'Category still has products', data: null, timestamp: '' },
      { status: 422 },
    )))

    const { result } = renderHook(() => useDeleteCategoryMutation(), { wrapper })
    result.current.mutate(10)

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error).toMatchObject({
      kind: 'BUSINESS_RULE',
      message: 'Category still has products',
    })
  })
})
