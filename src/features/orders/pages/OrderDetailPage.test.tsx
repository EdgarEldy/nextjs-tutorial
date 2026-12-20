import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import OrderDetailPage from './OrderDetailPage'
import { useAuthStore } from '@/stores/auth.store'

const server = setupServer()

beforeAll(() => server.listen())
afterEach(() => {
  server.resetHandlers()
  cleanup()
})
afterAll(() => server.close())

function apiResponse<T>(data: T) {
  return { success: true, message: 'OK', data, timestamp: '' }
}

function order(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    order_number: 'ORD-1',
    status: 'CONFIRMED',
    customer: { id: 9, first_name: 'Ada', last_name: 'Lovelace', telephone: '+1 234 567 890', email: 'ada@example.com', address: '1 Analytical Engine Way' },
    product: { id: 2, product_name: 'Widget', unit_price: 9.99, description: '', active: true, category_id: 1, category_name: 'Gadgets', images: [] },
    quantity: 2,
    total_amount: 19.98,
    items: [{ id: 1, product_id: 2, product_name: 'Widget', unit_price: 9.99, quantity: 2, subtotal: 19.98 }],
    ...overrides,
  }
}

function makeToken(roles: string[] = ['ADMIN']): string {
  const payload = {
    sub: 'admin', roles, permissions: [],
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'order-detail-test',
  }
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
  return `${encode({ alg: 'HS256' })}.${encode(payload)}.sig`
}

function renderPage(id = '1') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <OrderDetailPage id={id} />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  useAuthStore.getState().clearToken()
  useAuthStore.getState().setToken(makeToken())
})

describe('OrderDetailPage', () => {
  it('shows an error banner for an invalid order id without calling the API', async () => {
    renderPage('not-a-number')

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid order identifier.')
  })

  it('renders order detail with customer, product, items and the server total_amount', async () => {
    server.use(http.get('*/api/v1/orders/1', () => HttpResponse.json(apiResponse(order()))))

    renderPage()

    expect(await screen.findByText('Order ORD-1')).toBeInTheDocument()
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByText('ada@example.com -- +1 234 567 890')).toBeInTheDocument()
    expect(screen.getAllByText('Widget').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('€19.98').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument()
  })

  it('falls back to "Unknown customer" and "Unknown product" and omits the customer details card when both are null', async () => {
    server.use(http.get('*/api/v1/orders/1', () => HttpResponse.json(apiResponse(order({ customer: null, product: null })))))

    renderPage()

    expect(await screen.findByText('Order ORD-1')).toBeInTheDocument()
    expect(screen.getByText('Unknown customer')).toBeInTheDocument()
    expect(screen.getByText('Unknown product')).toBeInTheDocument()
    expect(screen.queryByText('Customer details')).not.toBeInTheDocument()
  })

  it('hides the edit action for a non-admin session', async () => {
    useAuthStore.getState().clearToken()
    useAuthStore.getState().setToken(makeToken(['USER']))
    server.use(http.get('*/api/v1/orders/1', () => HttpResponse.json(apiResponse(order()))))

    renderPage()

    await screen.findByText('Order ORD-1')
    expect(screen.queryByRole('button', { name: 'Edit order' })).not.toBeInTheDocument()
  })

  it('shows an error banner with retry when the order request fails', async () => {
    server.use(http.get('*/api/v1/orders/1', () => HttpResponse.json(
      { success: false, message: 'Unable to load this order', data: null, timestamp: '' },
      { status: 500 },
    )))

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load this order')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})
