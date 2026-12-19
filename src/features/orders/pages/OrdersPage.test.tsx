import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, delay } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import OrdersPage from './OrdersPage'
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
    status: 'PENDING',
    customer: { id: 9, first_name: 'Ada', last_name: 'Lovelace', telephone: '+1 234 567 890', email: 'ada@example.com', address: '1 Analytical Engine Way' },
    product: { id: 2, product_name: 'Widget', unit_price: 9.99, description: '', active: true, category_id: 1, category_name: 'Gadgets', images: [] },
    quantity: 2,
    total_amount: 19.98,
    items: [],
    ...overrides,
  }
}

function makeToken(roles: string[] = ['ADMIN']): string {
  const payload = {
    sub: 'admin', roles, permissions: [],
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'orders-page-test',
  }
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
  return `${encode({ alg: 'HS256' })}.${encode(payload)}.sig`
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <OrdersPage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  useAuthStore.getState().clearToken()
  useAuthStore.getState().setToken(makeToken())
})

describe('OrdersPage', () => {
  it('shows a loading state before the list resolves, then an empty state', async () => {
    server.use(http.get('*/api/v1/orders', async () => {
      await delay(50)
      return HttpResponse.json(apiResponse({ content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }))
    }))

    renderPage()

    expect(screen.getByRole('status', { name: 'Loading orders' })).toBeInTheDocument()
    expect(await screen.findByText('No orders found')).toBeInTheDocument()
  })

  it('shows an error banner with retry when the list request fails', async () => {
    server.use(http.get('*/api/v1/orders', () => HttpResponse.json(
      { success: false, message: 'Unable to load orders', data: null, timestamp: '' },
      { status: 500 },
    )))

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load orders')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('renders an order row with customer, product and formatted total', async () => {
    server.use(http.get('*/api/v1/orders', () => HttpResponse.json(apiResponse({
      content: [order()], page: 0, size: 10, totalElements: 1, totalPages: 1,
    }))))

    renderPage()

    const row = await screen.findByRole('row', { name: /ORD-1/ })
    expect(within(row).getByText('Ada Lovelace')).toBeInTheDocument()
    expect(within(row).getByText('Widget')).toBeInTheDocument()
    expect(within(row).getByText('€19.98')).toBeInTheDocument()
  })

  it('falls back to "Unknown customer" and "Unknown product" when either is null', async () => {
    server.use(http.get('*/api/v1/orders', () => HttpResponse.json(apiResponse({
      content: [order({ customer: null, product: null })], page: 0, size: 10, totalElements: 1, totalPages: 1,
    }))))

    renderPage()

    const row = await screen.findByRole('row', { name: /ORD-1/ })
    expect(within(row).getByText('Unknown customer')).toBeInTheDocument()
    expect(within(row).getByText('Unknown product')).toBeInTheDocument()
  })

  it('scopes the customer and product filters to the currently loaded page, labels that scope, and filters the visible rows', async () => {
    server.use(http.get('*/api/v1/orders', () => HttpResponse.json(apiResponse({
      content: [
        order(),
        order({ id: 2, order_number: 'ORD-2', customer: { id: 10, first_name: 'Grace', last_name: 'Hopper', telephone: '+1 222 333 444', email: 'grace@example.com', address: '1 Compiler St' }, product: { id: 3, product_name: 'Gadget', unit_price: 5, description: '', active: true, category_id: 1, category_name: 'Gadgets', images: [] } }),
      ],
      page: 0, size: 10, totalElements: 2, totalPages: 1,
    }))))

    renderPage()

    await screen.findByRole('row', { name: /ORD-1/ })
    await screen.findByRole('row', { name: /ORD-2/ })
    expect(screen.getByText(/only cover customers and products appearing on the currently loaded page/)).toBeInTheDocument()

    const customerFilter = screen.getByLabelText('Filter by customer')
    // Only the two distinct customers on this loaded page are offered, not
    // the full customer catalog.
    expect(within(customerFilter).getAllByRole('option')).toHaveLength(3)
    expect(within(customerFilter).getByRole('option', { name: 'Ada Lovelace' })).toBeInTheDocument()
    expect(within(customerFilter).getByRole('option', { name: 'Grace Hopper' })).toBeInTheDocument()

    await userEvent.selectOptions(customerFilter, '9')

    expect(screen.getByRole('row', { name: /ORD-1/ })).toBeInTheDocument()
    expect(screen.queryByRole('row', { name: /ORD-2/ })).not.toBeInTheDocument()
  })

  it('hides edit, delete and the status select for a non-admin session', async () => {
    useAuthStore.getState().clearToken()
    useAuthStore.getState().setToken(makeToken(['USER']))
    server.use(http.get('*/api/v1/orders', () => HttpResponse.json(apiResponse({
      content: [order()], page: 0, size: 10, totalElements: 1, totalPages: 1,
    }))))

    renderPage()

    const row = await screen.findByRole('row', { name: /ORD-1/ })
    expect(within(row).queryByRole('button', { name: 'Edit ORD-1' })).not.toBeInTheDocument()
    expect(within(row).queryByRole('button', { name: 'Delete ORD-1' })).not.toBeInTheDocument()
    expect(within(row).queryByRole('combobox')).not.toBeInTheDocument()
    expect(within(row).getByText('PENDING')).toBeInTheDocument()
  })

  it('lets an admin update an order status through the inline select', async () => {
    // The order list refetches after the status mutation invalidates it, so
    // the GET handler must reflect the same server-side state change instead
    // of always returning PENDING.
    let currentStatus = 'PENDING'
    server.use(
      http.get('*/api/v1/orders', () => HttpResponse.json(apiResponse({
        content: [order({ status: currentStatus })], page: 0, size: 10, totalElements: 1, totalPages: 1,
      }))),
      http.patch('*/api/v1/orders/1/status', async ({ request }) => {
        await expect(request.json()).resolves.toEqual({ status: 'CONFIRMED' })
        currentStatus = 'CONFIRMED'
        return HttpResponse.json(apiResponse(order({ status: currentStatus })))
      }),
    )

    renderPage()

    const row = await screen.findByRole('row', { name: /ORD-1/ })
    const statusSelect = within(row).getByRole('combobox', { name: 'Status for ORD-1' })
    await userEvent.selectOptions(statusSelect, 'CONFIRMED')

    await waitFor(() => expect(statusSelect).toHaveValue('CONFIRMED'))
  })

  it('shows a delete rejection inline and keeps the order row', async () => {
    server.use(
      http.get('*/api/v1/orders', () => HttpResponse.json(apiResponse({
        content: [order()], page: 0, size: 10, totalElements: 1, totalPages: 1,
      }))),
      http.delete('*/api/v1/orders/1', () => HttpResponse.json(
        { success: false, message: 'Unable to delete this order', data: null, timestamp: '' },
        { status: 500 },
      )),
    )

    renderPage()

    await screen.findByRole('row', { name: /ORD-1/ })
    await userEvent.click(screen.getByRole('button', { name: 'Delete ORD-1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to delete this order')
    expect(screen.getByText('ORD-1')).toBeInTheDocument()
  })
})
