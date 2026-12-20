import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { ReactNode } from 'react'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { useCategories, useCategory, useCategoryOptions } from './useCategories'

const server = setupServer()

beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function apiResponse<T>(data: T) {
  return { success: true, message: 'OK', data, timestamp: '' }
}

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}

describe('useCategories', () => {
  it('resolves a paginated category list', async () => {
    server.use(http.get('*/api/v1/categories', () => HttpResponse.json(apiResponse({
      content: [{ id: 1, category_name: 'Garden', products: [] }],
      page: 0, size: 20, totalElements: 1, totalPages: 1,
    }))))

    const { result } = renderHook(() => useCategories({ page: 0, size: 20 }), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.content).toHaveLength(1)
  })

  it('surfaces a list request failure', async () => {
    server.use(http.get('*/api/v1/categories', () => HttpResponse.json(
      { success: false, message: 'Server error', data: null, timestamp: '' },
      { status: 500 },
    )))

    const { result } = renderHook(() => useCategories({ page: 0, size: 20 }), { wrapper })

    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})

describe('useCategory', () => {
  it('stays disabled for a non-positive id', () => {
    const { result } = renderHook(() => useCategory(0), { wrapper })

    expect(result.current.fetchStatus).toBe('idle')
    expect(result.current.isSuccess).toBe(false)
  })

  it('resolves a category with its products filled in', async () => {
    server.use(http.get('*/api/v1/categories/1', () => HttpResponse.json(apiResponse({
      id: 1, category_name: 'Garden', products: [{ id: 5, product_name: 'Hose' }],
    }))))

    const { result } = renderHook(() => useCategory(1), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.products).toHaveLength(1)
  })
})

describe('useCategoryOptions', () => {
  it('requests every category on a single large page and flattens the content', async () => {
    server.use(http.get('*/api/v1/categories', ({ request }) => {
      const url = new URL(request.url)
      expect(url.searchParams.get('page')).toBe('0')
      expect(url.searchParams.get('size')).toBe('1000')
      return HttpResponse.json(apiResponse({
        content: [
          { id: 1, category_name: 'Garden', products: [] },
          { id: 2, category_name: 'Indoor', products: [] },
        ],
        page: 0, size: 1000, totalElements: 2, totalPages: 1,
      }))
    }))

    const { result } = renderHook(() => useCategoryOptions(), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([
      { id: 1, category_name: 'Garden', products: [] },
      { id: 2, category_name: 'Indoor', products: [] },
    ])
  })
})
