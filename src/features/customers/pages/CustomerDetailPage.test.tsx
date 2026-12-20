import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, delay } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import CustomerDetailPage from './CustomerDetailPage'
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

function makeToken(): string {
  const payload = {
    sub: 'admin', roles: ['ADMIN'], permissions: [],
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'customer-detail-test',
  }
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
  return `${encode({ alg: 'HS256' })}.${encode(payload)}.sig`
}

function renderPage(id: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <CustomerDetailPage id={id} />
    </QueryClientProvider>,
  )
}

function orderHistoryPage(overrides: Record<string, unknown> = {}) {
  return apiResponse({
    content: [{
      id: 1, order_number: 'ORD-001', status: 'CONFIRMED',
      product: { id: 1, product_name: 'Headphones', unit_price: 49.99 },
      quantity: 1, total_amount: 49.99, items: [],
    }],
    page: 0, size: 5, totalElements: 1, totalPages: 1,
    ...overrides,
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  useAuthStore.getState().clearToken()
  useAuthStore.getState().setToken(makeToken())
  server.use(http.get('*/api/v1/customers/*/orders', () => HttpResponse.json(orderHistoryPage())))
})

describe('CustomerDetailPage', () => {
  it('shows a not-found empty state for a non-numeric id without calling the API', () => {
    renderPage('not-a-number')
    expect(screen.getByText('Customer not found')).toBeInTheDocument()
    expect(screen.getByText('No customer exists for this link.')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Back to customers/ })[0]).toHaveAttribute('href', '/customers')
  })

  it('shows a loading state before the customer resolves', async () => {
    server.use(http.get('*/api/v1/customers/1', async () => {
      await delay(50)
      return HttpResponse.json(apiResponse({
        id: 1, first_name: 'Ada', last_name: 'Lovelace', telephone: '+1 234 567 890',
        email: 'ada@example.com', address: '1 Analytical Engine Way', products: [], total: 0,
      }))
    }))

    renderPage('1')

    expect(screen.getByRole('status', { name: 'Loading customer' })).toBeInTheDocument()
    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument()
  })

  it('shows a not-found empty state when the backend returns a 404', async () => {
    server.use(http.get('*/api/v1/customers/1', () => HttpResponse.json(
      { success: false, message: 'Customer not found', data: null, timestamp: '' },
      { status: 404 },
    )))

    renderPage('1')

    expect(await screen.findByText('Customer not found')).toBeInTheDocument()
    expect(screen.getByText('This customer may have been removed.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })

  it('shows an error banner with retry when the detail request fails for a non-404 reason', async () => {
    server.use(http.get('*/api/v1/customers/1', () => HttpResponse.json(
      { success: false, message: 'Unable to load this customer', data: null, timestamp: '' },
      { status: 500 },
    )))

    renderPage('1')

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load this customer')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('renders customer information, the server total and an empty ordered-products state', async () => {
    server.use(http.get('*/api/v1/customers/1', () => HttpResponse.json(apiResponse({
      id: 1, first_name: 'Ada', last_name: 'Lovelace', telephone: '+1 234 567 890',
      email: 'ada@example.com', address: '1 Analytical Engine Way', products: [], total: 0,
    }))))

    renderPage('1')

    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByText('1 Analytical Engine Way')).toBeInTheDocument()
    expect(screen.getByText('€0.00')).toBeInTheDocument()
    expect(screen.getByText('No ordered products')).toBeInTheDocument()
  })

  it('renders products keyed by order_id, showing the same product twice with separate orders', async () => {
    server.use(http.get('*/api/v1/customers/1', () => HttpResponse.json(apiResponse({
      id: 1, first_name: 'Ada', last_name: 'Lovelace', telephone: '+1 234 567 890',
      email: 'ada@example.com', address: '1 Analytical Engine Way',
      products: [
        { order_id: 101, product_id: 5, product_name: 'Widget', unit_price: 10, quantity: 1, total: 10 },
        { order_id: 102, product_id: 5, product_name: 'Widget', unit_price: 10, quantity: 2, total: 20 },
      ],
      total: 30,
    }))))

    renderPage('1')

    expect(await screen.findByText('#101')).toBeInTheDocument()
    expect(screen.getByText('#102')).toBeInTheDocument()
    const widgetRows = screen.getAllByText('Widget')
    expect(widgetRows).toHaveLength(2)
    expect(screen.getByText('€30.00')).toBeInTheDocument()
  })

  it('loads and paginates the order history, tolerating a null embedded product', async () => {
    server.use(http.get('*/api/v1/customers/1', () => HttpResponse.json(apiResponse({
      id: 1, first_name: 'Ada', last_name: 'Lovelace', telephone: '+1 234 567 890',
      email: 'ada@example.com', address: '1 Analytical Engine Way', products: [], total: 0,
    }))))
    server.use(http.get('*/api/v1/customers/1/orders', ({ request }) => {
      const url = new URL(request.url)
      const page = url.searchParams.get('page')
      if (page === '1') {
        return HttpResponse.json(orderHistoryPage({
          content: [{
            id: 2, order_number: 'ORD-002', status: 'PENDING',
            product: null, quantity: 3, total_amount: 15, items: [],
          }],
          page: 1, totalPages: 2,
        }))
      }
      return HttpResponse.json(orderHistoryPage({ totalPages: 2 }))
    }))

    renderPage('1')

    const firstRow = await screen.findByRole('row', { name: /ORD-001/ })
    expect(within(firstRow).getByText('Headphones')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Next' }))

    const secondRow = await screen.findByRole('row', { name: /ORD-002/ })
    expect(within(secondRow).getByText('Unknown product')).toBeInTheDocument()
  })
})
