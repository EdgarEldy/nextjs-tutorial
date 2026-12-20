import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import {
  checkoutOrder,
  deleteOrder,
  getOrder,
  getOrders,
  updateOrder,
  updateOrderStatus,
} from './orders.service'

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
    items: [{ id: 1, product_id: 2, product_name: 'Widget', unit_price: 9.99, quantity: 2, subtotal: 19.98 }],
    ...overrides,
  }
}

describe('orders service', () => {
  it('fetches the flat, paginated order list through the authenticated client', async () => {
    server.use(http.get('*/api/v1/orders', ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer test-token')
      const url = new URL(request.url)
      expect(url.searchParams.get('page')).toBe('0')
      expect(url.searchParams.get('size')).toBe('10')
      return HttpResponse.json(apiResponse({
        content: [order()], page: 0, size: 10, totalElements: 1, totalPages: 1,
      }))
    }))

    localStorage.setItem('token', 'test-token')
    await expect(getOrders({ page: 0, size: 10 })).resolves.toMatchObject({ content: [{ order_number: 'ORD-1' }] })
  })

  it('fetches one order detail through the authenticated client', async () => {
    server.use(http.get('*/api/v1/orders/1', ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer test-token')
      return HttpResponse.json(apiResponse(order()))
    }))

    localStorage.setItem('token', 'test-token')
    await expect(getOrder(1)).resolves.toMatchObject({ order_number: 'ORD-1' })
  })

  it('checks out the current cart with no request body', async () => {
    server.use(http.post('*/api/v1/orders', async ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer test-token')
      const text = await request.text()
      expect(text).toBe('')
      return HttpResponse.json(apiResponse(order()))
    }))

    localStorage.setItem('token', 'test-token')
    await expect(checkoutOrder()).resolves.toMatchObject({ total_amount: 19.98 })
  })

  it('updates an order directly (admin edit) through the authenticated client', async () => {
    server.use(http.put('*/api/v1/orders/1', async ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer test-token')
      await expect(request.json()).resolves.toEqual({ customer_id: 9, product_id: 2, quantity: 3 })
      return HttpResponse.json(apiResponse(order({ quantity: 3, total_amount: 29.97 })))
    }))

    localStorage.setItem('token', 'test-token')
    await expect(updateOrder(1, { customer_id: 9, product_id: 2, quantity: 3 })).resolves
      .toMatchObject({ quantity: 3, total_amount: 29.97 })
  })

  it('updates an order status through the authenticated client', async () => {
    server.use(http.patch('*/api/v1/orders/1/status', async ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer test-token')
      await expect(request.json()).resolves.toEqual({ status: 'CONFIRMED' })
      return HttpResponse.json(apiResponse(order({ status: 'CONFIRMED' })))
    }))

    localStorage.setItem('token', 'test-token')
    await expect(updateOrderStatus(1, { status: 'CONFIRMED' })).resolves.toMatchObject({ status: 'CONFIRMED' })
  })

  it('deletes an order through the authenticated client', async () => {
    server.use(http.delete('*/api/v1/orders/1', ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer test-token')
      return HttpResponse.json(apiResponse(null))
    }))

    localStorage.setItem('token', 'test-token')
    await expect(deleteOrder(1)).resolves.toBeUndefined()
  })

  it('normalizes a 404 for a missing order into a NOT_FOUND AppError', async () => {
    server.use(http.get('*/api/v1/orders/999', () => HttpResponse.json(
      { success: false, message: 'Order not found', data: null, timestamp: '' },
      { status: 404 },
    )))

    localStorage.setItem('token', 'test-token')
    await expect(getOrder(999)).rejects.toMatchObject({ kind: 'NOT_FOUND', status: 404, message: 'Order not found' })
  })
})
