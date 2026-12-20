import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { ReactNode } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { useCustomer, useCustomerOrders, useCustomers } from './useCustomers'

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

beforeEach(() => {
  localStorage.setItem('token', 'test-token')
})

describe('useCustomers', () => {
  it('resolves a paginated, name-searchable customer list', async () => {
    server.use(http.get('*/api/v1/customers', ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer test-token')
      return HttpResponse.json(apiResponse({
        content: [{
          id: 1, first_name: 'Ada', last_name: 'Lovelace', telephone: '+1 234 567 890',
          email: 'ada@example.com', address: '1 Analytical Engine Way', products: [], total: 0,
        }],
        page: 0, size: 10, totalElements: 1, totalPages: 1,
      }))
    }))

    const { result } = renderHook(() => useCustomers({ page: 0, size: 10 }), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.content).toHaveLength(1)
  })

  it('surfaces a list request failure', async () => {
    server.use(http.get('*/api/v1/customers', () => HttpResponse.json(
      { success: false, message: 'Server error', data: null, timestamp: '' },
      { status: 500 },
    )))

    const { result } = renderHook(() => useCustomers({ page: 0, size: 10 }), { wrapper })

    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})

describe('useCustomer', () => {
  it('stays disabled for a non-positive id', () => {
    const { result } = renderHook(() => useCustomer(0), { wrapper })

    expect(result.current.fetchStatus).toBe('idle')
    expect(result.current.isSuccess).toBe(false)
  })

  it('resolves a customer with its rolled-up products and total', async () => {
    server.use(http.get('*/api/v1/customers/1', () => HttpResponse.json(apiResponse({
      id: 1, first_name: 'Ada', last_name: 'Lovelace', telephone: '+1 234 567 890',
      email: 'ada@example.com', address: '1 Analytical Engine Way',
      products: [
        { order_id: 101, product_id: 5, product_name: 'Widget', unit_price: 10, quantity: 1, total: 10 },
      ],
      total: 10,
    }))))

    const { result } = renderHook(() => useCustomer(1), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.products).toHaveLength(1)
    expect(result.current.data?.total).toBe(10)
  })
})

describe('useCustomerOrders', () => {
  it('stays disabled for a non-positive id', () => {
    const { result } = renderHook(() => useCustomerOrders(0, { page: 0, size: 5 }), { wrapper })

    expect(result.current.fetchStatus).toBe('idle')
    expect(result.current.isSuccess).toBe(false)
  })

  it('resolves one customer\'s paginated order history', async () => {
    server.use(http.get('*/api/v1/customers/1/orders', ({ request }) => {
      const url = new URL(request.url)
      expect(url.searchParams.get('page')).toBe('0')
      expect(url.searchParams.get('size')).toBe('5')
      return HttpResponse.json(apiResponse({
        content: [{
          id: 1, order_number: 'ORD-001', status: 'CONFIRMED',
          product: { id: 1, product_name: 'Widget', unit_price: 10 },
          quantity: 1, total_amount: 10, items: [],
        }],
        page: 0, size: 5, totalElements: 1, totalPages: 1,
      }))
    }))

    const { result } = renderHook(() => useCustomerOrders(1, { page: 0, size: 5 }), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.content).toHaveLength(1)
  })

  it('surfaces an order-history request failure', async () => {
    server.use(http.get('*/api/v1/customers/1/orders', () => HttpResponse.json(
      { success: false, message: 'Server error', data: null, timestamp: '' },
      { status: 500 },
    )))

    const { result } = renderHook(() => useCustomerOrders(1, { page: 0, size: 5 }), { wrapper })

    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})
