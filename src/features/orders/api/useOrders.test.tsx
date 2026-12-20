import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { ReactNode } from 'react'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { useCustomerOptions, useOrder, useOrders, useProductOptions } from './useOrders'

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

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}

describe('useOrders', () => {
  it('resolves a flat paginated order list', async () => {
    server.use(http.get('*/api/v1/orders', () => HttpResponse.json(apiResponse({
      content: [order()], page: 0, size: 10, totalElements: 1, totalPages: 1,
    }))))

    const { result } = renderHook(() => useOrders({ page: 0, size: 10 }), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.content).toHaveLength(1)
  })

  it('surfaces a list request failure', async () => {
    server.use(http.get('*/api/v1/orders', () => HttpResponse.json(
      { success: false, message: 'Server error', data: null, timestamp: '' },
      { status: 500 },
    )))

    const { result } = renderHook(() => useOrders({ page: 0, size: 10 }), { wrapper })

    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})

describe('useOrder', () => {
  it('stays disabled for a non-positive id', () => {
    const { result } = renderHook(() => useOrder(0), { wrapper })

    expect(result.current.fetchStatus).toBe('idle')
    expect(result.current.isSuccess).toBe(false)
  })

  it('resolves one order with embedded customer, product and items', async () => {
    server.use(http.get('*/api/v1/orders/1', () => HttpResponse.json(apiResponse(order()))))

    const { result } = renderHook(() => useOrder(1), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.order_number).toBe('ORD-1')
  })
})

describe('useCustomerOptions', () => {
  it('requests every customer on a single large page and flattens the content', async () => {
    server.use(http.get('*/api/v1/customers', ({ request }) => {
      const url = new URL(request.url)
      expect(url.searchParams.get('page')).toBe('0')
      expect(url.searchParams.get('size')).toBe('1000')
      return HttpResponse.json(apiResponse({
        content: [
          { id: 9, first_name: 'Ada', last_name: 'Lovelace', telephone: '+1 234 567 890', email: 'ada@example.com', address: '1 Analytical Engine Way', products: [], total: 0 },
        ],
        page: 0, size: 1000, totalElements: 1, totalPages: 1,
      }))
    }))

    const { result } = renderHook(() => useCustomerOptions(), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([
      { id: 9, first_name: 'Ada', last_name: 'Lovelace', telephone: '+1 234 567 890', email: 'ada@example.com', address: '1 Analytical Engine Way', products: [], total: 0 },
    ])
  })

  it('surfaces a customer options request failure', async () => {
    server.use(http.get('*/api/v1/customers', () => HttpResponse.json(
      { success: false, message: 'Server error', data: null, timestamp: '' },
      { status: 500 },
    )))

    const { result } = renderHook(() => useCustomerOptions(), { wrapper })

    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})

describe('useProductOptions', () => {
  it('requests every product on a single large page and flattens the content', async () => {
    server.use(http.get('*/api/v1/products', ({ request }) => {
      const url = new URL(request.url)
      expect(url.searchParams.get('page')).toBe('0')
      expect(url.searchParams.get('size')).toBe('1000')
      return HttpResponse.json(apiResponse({
        content: [
          { id: 2, product_name: 'Widget', unit_price: 9.99, description: '', active: true, category_id: 1, category_name: 'Gadgets', images: [] },
        ],
        page: 0, size: 1000, totalElements: 1, totalPages: 1,
      }))
    }))

    const { result } = renderHook(() => useProductOptions(), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([
      { id: 2, product_name: 'Widget', unit_price: 9.99, description: '', active: true, category_id: 1, category_name: 'Gadgets', images: [] },
    ])
  })

  it('surfaces a product options request failure', async () => {
    server.use(http.get('*/api/v1/products', () => HttpResponse.json(
      { success: false, message: 'Server error', data: null, timestamp: '' },
      { status: 500 },
    )))

    const { result } = renderHook(() => useProductOptions(), { wrapper })

    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})
