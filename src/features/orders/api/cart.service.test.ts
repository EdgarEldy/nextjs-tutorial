import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import {
  addCartItem,
  clearCart,
  getCart,
  removeCartItem,
  updateCartItem,
} from './cart.service'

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

describe('cart service', () => {
  it('fetches the current cart through the authenticated client', async () => {
    server.use(http.get('*/api/v1/cart', ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer test-token')
      return HttpResponse.json(apiResponse(cart()))
    }))

    localStorage.setItem('token', 'test-token')
    await expect(getCart()).resolves.toMatchObject({ total: 19.98 })
  })

  it('adds an item through the authenticated client, returning the updated cart', async () => {
    server.use(http.post('*/api/v1/cart/items', async ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer test-token')
      await expect(request.json()).resolves.toEqual({ product_id: 2, quantity: 1 })
      return HttpResponse.json(apiResponse(cart({ total: 29.97 })))
    }))

    localStorage.setItem('token', 'test-token')
    await expect(addCartItem({ product_id: 2, quantity: 1 })).resolves.toMatchObject({ total: 29.97 })
  })

  it('updates a cart item quantity through the authenticated client', async () => {
    server.use(http.patch('*/api/v1/cart/items/1', async ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer test-token')
      await expect(request.json()).resolves.toEqual({ quantity: 5 })
      return HttpResponse.json(apiResponse(cart({ total: 49.95 })))
    }))

    localStorage.setItem('token', 'test-token')
    await expect(updateCartItem(1, { quantity: 5 })).resolves.toMatchObject({ total: 49.95 })
  })

  it('removes a cart item through the authenticated client, returning the updated cart', async () => {
    server.use(http.delete('*/api/v1/cart/items/1', ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer test-token')
      return HttpResponse.json(apiResponse(cart({ items: [], total: 0 })))
    }))

    localStorage.setItem('token', 'test-token')
    await expect(removeCartItem(1)).resolves.toMatchObject({ items: [], total: 0 })
  })

  it('clears the cart through the authenticated client, returning the updated (empty) cart', async () => {
    server.use(http.delete('*/api/v1/cart', ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer test-token')
      return HttpResponse.json(apiResponse(cart({ items: [], total: 0 })))
    }))

    localStorage.setItem('token', 'test-token')
    await expect(clearCart()).resolves.toMatchObject({ items: [], total: 0 })
  })

  it('normalizes a server error into an AppError', async () => {
    server.use(http.get('*/api/v1/cart', () => HttpResponse.json(
      { success: false, message: 'Cart unavailable', data: null, timestamp: '' },
      { status: 500 },
    )))

    localStorage.setItem('token', 'test-token')
    await expect(getCart()).rejects.toMatchObject({ kind: 'SERVER', status: 500, message: 'Cart unavailable' })
  })
})
