import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import {
  buildCustomerParams,
  createCustomer,
  deleteCustomer,
  getCustomer,
  getCustomerOrders,
  getCustomers,
  updateCustomer,
} from './customers.service'

const server = setupServer()

beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function apiResponse<T>(data: T) {
  return { success: true, message: 'OK', data, timestamp: '' }
}

function customer(overrides: Partial<Parameters<typeof apiResponse>[0]> = {}) {
  return {
    id: 9,
    first_name: 'Ada',
    last_name: 'Lovelace',
    telephone: '+1 234 567 890',
    email: 'ada@example.com',
    address: '1 Analytical Engine Way',
    products: [],
    total: 0,
    ...overrides,
  }
}

describe('buildCustomerParams', () => {
  it('omits an empty or undefined search filter', () => {
    expect(buildCustomerParams({ page: 0, size: 10 })).toEqual({ page: 0, size: 10 })
    expect(buildCustomerParams({ page: 0, size: 10, search: '   ' })).toEqual({ page: 0, size: 10 })
  })

  it('keeps a trimmed search and the optional sort when set', () => {
    expect(buildCustomerParams({ page: 1, size: 20, sort: 'lastName,asc', search: '  ada  ' })).toEqual({
      page: 1, size: 20, sort: 'lastName,asc', search: 'ada',
    })
  })
})

describe('customers service', () => {
  it('fetches the customer list through the authenticated client, without an empty search param', async () => {
    server.use(http.get('*/api/v1/customers', ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer test-token')
      const url = new URL(request.url)
      expect(url.searchParams.has('search')).toBe(false)
      return HttpResponse.json(apiResponse({
        content: [customer()], page: 0, size: 10, totalElements: 1, totalPages: 1,
      }))
    }))

    localStorage.setItem('token', 'test-token')
    await expect(getCustomers({ page: 0, size: 10, search: '' })).resolves
      .toMatchObject({ content: [{ first_name: 'Ada' }] })
  })

  it('forwards a set search as a query param', async () => {
    server.use(http.get('*/api/v1/customers', ({ request }) => {
      const url = new URL(request.url)
      expect(url.searchParams.get('search')).toBe('ada')
      return HttpResponse.json(apiResponse({
        content: [], page: 0, size: 10, totalElements: 0, totalPages: 0,
      }))
    }))

    localStorage.setItem('token', 'test-token')
    await getCustomers({ page: 0, size: 10, search: 'ada' })
  })

  it('fetches one customer detail through the authenticated client', async () => {
    server.use(http.get('*/api/v1/customers/9', ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer test-token')
      return HttpResponse.json(apiResponse(customer()))
    }))

    localStorage.setItem('token', 'test-token')
    await expect(getCustomer(9)).resolves.toMatchObject({ first_name: 'Ada' })
  })

  it('fetches a customer order-history page through the authenticated client', async () => {
    server.use(http.get('*/api/v1/customers/9/orders', ({ request }) => {
      expect(request.headers.get('authorization')).toBe('Bearer test-token')
      const url = new URL(request.url)
      expect(url.searchParams.get('page')).toBe('0')
      expect(url.searchParams.get('size')).toBe('5')
      return HttpResponse.json(apiResponse({
        content: [{
          id: 1, order_number: 'ORD-1', status: 'CONFIRMED',
          product: { id: 1, product_name: 'Widget', unit_price: 9.99 },
          quantity: 2, total_amount: 19.98, items: [],
        }],
        page: 0, size: 5, totalElements: 1, totalPages: 1,
      }))
    }))

    localStorage.setItem('token', 'test-token')
    await expect(getCustomerOrders(9, { page: 0, size: 5 })).resolves
      .toMatchObject({ content: [{ order_number: 'ORD-1' }] })
  })

  it('creates, updates and deletes through the authenticated client', async () => {
    server.use(
      http.post('*/api/v1/customers', async ({ request }) => {
        expect(request.headers.get('authorization')).toBe('Bearer test-token')
        await expect(request.json()).resolves.toEqual({
          first_name: 'Grace', last_name: 'Hopper', telephone: '+1 222 333 444',
          email: 'grace@example.com', address: '1 Compiler St',
        })
        return HttpResponse.json(apiResponse(customer({
          id: 10, first_name: 'Grace', last_name: 'Hopper', telephone: '+1 222 333 444',
          email: 'grace@example.com', address: '1 Compiler St',
        })))
      }),
      http.put('*/api/v1/customers/10', async ({ request }) => {
        expect(request.headers.get('authorization')).toBe('Bearer test-token')
        await expect(request.json()).resolves.toMatchObject({ address: '2 Compiler St' })
        return HttpResponse.json(apiResponse(customer({ id: 10, address: '2 Compiler St' })))
      }),
      http.delete('*/api/v1/customers/10', ({ request }) => {
        expect(request.headers.get('authorization')).toBe('Bearer test-token')
        return HttpResponse.json(apiResponse(null))
      }),
    )

    localStorage.setItem('token', 'test-token')
    await expect(createCustomer({
      first_name: 'Grace', last_name: 'Hopper', telephone: '+1 222 333 444',
      email: 'grace@example.com', address: '1 Compiler St',
    })).resolves.toMatchObject({ first_name: 'Grace' })
    await expect(updateCustomer(10, {
      first_name: 'Grace', last_name: 'Hopper', telephone: '+1 222 333 444',
      email: 'grace@example.com', address: '2 Compiler St',
    })).resolves.toMatchObject({ address: '2 Compiler St' })
    await expect(deleteCustomer(10)).resolves.toBeUndefined()
  })

  it('rejects creation with a BUSINESS_RULE error when the email is already used', async () => {
    server.use(http.post('*/api/v1/customers', () => HttpResponse.json(
      { success: false, message: 'Email is already in use', data: null, timestamp: '' },
      { status: 422 },
    )))

    localStorage.setItem('token', 'test-token')
    await expect(createCustomer({
      first_name: 'Ada', last_name: 'Lovelace', telephone: '+1 234 567 890',
      email: 'ada@example.com', address: '1 Analytical Engine Way',
    })).rejects.toMatchObject({ kind: 'BUSINESS_RULE', message: 'Email is already in use' })
  })
})
