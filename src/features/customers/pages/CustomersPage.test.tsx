import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, delay } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import CustomersPage from './CustomersPage'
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

function customer(overrides: Record<string, unknown> = {}) {
  return {
    id: 1, first_name: 'Ada', last_name: 'Lovelace', telephone: '+1 234 567 890',
    email: 'ada@example.com', address: '1 Analytical Engine Way', products: [], total: 149.95,
    ...overrides,
  }
}

function makeToken(roles: string[] = ['ADMIN']): string {
  const payload = {
    sub: 'admin', roles, permissions: [],
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'customers-page-test',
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
      <CustomersPage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  useAuthStore.getState().clearToken()
  useAuthStore.getState().setToken(makeToken())
})

describe('CustomersPage', () => {
  it('shows a loading state before the list resolves, then an empty state', async () => {
    server.use(http.get('*/api/v1/customers', async () => {
      await delay(50)
      return HttpResponse.json(apiResponse({ content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }))
    }))

    renderPage()

    expect(screen.getByRole('status', { name: 'Loading customers' })).toBeInTheDocument()
    expect(await screen.findByText('No customers found')).toBeInTheDocument()
  })

  it('shows an error banner with retry when the list request fails', async () => {
    server.use(http.get('*/api/v1/customers', () => HttpResponse.json(
      { success: false, message: 'Unable to load customers', data: null, timestamp: '' },
      { status: 500 },
    )))

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load customers')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('renders customer rows with name, email, telephone and formatted total', async () => {
    server.use(http.get('*/api/v1/customers', () => HttpResponse.json(apiResponse({
      content: [customer()], page: 0, size: 10, totalElements: 1, totalPages: 1,
    }))))

    renderPage()

    const row = await screen.findByRole('row', { name: /Ada Lovelace/ })
    expect(within(row).getByText('ada@example.com')).toBeInTheDocument()
    expect(within(row).getByText('+1 234 567 890')).toBeInTheDocument()
    expect(within(row).getByText('€149.95')).toBeInTheDocument()
  })

  it('hides edit and delete actions for a non-admin session', async () => {
    useAuthStore.getState().clearToken()
    useAuthStore.getState().setToken(makeToken(['USER']))
    server.use(http.get('*/api/v1/customers', () => HttpResponse.json(apiResponse({
      content: [customer()], page: 0, size: 10, totalElements: 1, totalPages: 1,
    }))))

    renderPage()

    const row = await screen.findByRole('row', { name: /Ada Lovelace/ })
    expect(within(row).queryByRole('button', { name: 'Edit Ada Lovelace' })).not.toBeInTheDocument()
    expect(within(row).queryByRole('button', { name: 'Delete Ada Lovelace' })).not.toBeInTheDocument()
  })

  it('omits an unset search and sends a set search as a query param', async () => {
    let lastSearch: URLSearchParams | undefined
    server.use(http.get('*/api/v1/customers', ({ request }) => {
      lastSearch = new URL(request.url).searchParams
      return HttpResponse.json(apiResponse({ content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }))
    }))

    renderPage()
    await screen.findByText('No customers found')
    expect(lastSearch?.has('search')).toBe(false)

    await userEvent.type(screen.getByLabelText('Search by name'), 'ada')
    await screen.findByText('No customers found')
    expect(lastSearch?.get('search')).toBe('ada')
  })

  it('shows a delete rejection inline and keeps the customer row', async () => {
    server.use(
      http.get('*/api/v1/customers', () => HttpResponse.json(apiResponse({
        content: [customer()], page: 0, size: 10, totalElements: 1, totalPages: 1,
      }))),
      http.delete('*/api/v1/customers/1', () => HttpResponse.json(
        { success: false, message: 'Unable to delete this customer', data: null, timestamp: '' },
        { status: 500 },
      )),
    )

    renderPage()

    await screen.findByRole('row', { name: /Ada Lovelace/ })
    await userEvent.click(screen.getByRole('button', { name: 'Delete Ada Lovelace' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to delete this customer')
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
  })
})
