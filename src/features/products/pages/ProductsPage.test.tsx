import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, delay } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import ProductsPage from './ProductsPage'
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

function categoriesPage() {
  return apiResponse({
    content: [{ id: 1, category_name: 'Electronics', created_at: '', updated_at: '', products: [] }],
    page: 0, size: 1000, totalElements: 1, totalPages: 1,
  })
}

function product(overrides: Record<string, unknown> = {}) {
  return {
    id: 1, product_name: 'Headphones', unit_price: 49.99, description: '',
    active: true, category_id: 1, category_name: 'Electronics',
    images: [{ id: 1, image_url: 'https://example.com/a.jpg', alt_text: 'Headphones', is_primary: true, display_order: 0 }],
    ...overrides,
  }
}

function makeToken(roles: string[] = ['ADMIN']): string {
  const payload = {
    sub: 'admin', roles, permissions: [],
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'products-page-test',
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
      <ProductsPage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  useAuthStore.getState().clearToken()
  useAuthStore.getState().setToken(makeToken())
  server.use(http.get('*/api/v1/categories', () => HttpResponse.json(categoriesPage())))
})

describe('ProductsPage', () => {
  it('shows a loading state before the list resolves, then an empty state', async () => {
    server.use(http.get('*/api/v1/products', async () => {
      await delay(50)
      return HttpResponse.json(apiResponse({ content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }))
    }))

    renderPage()

    expect(screen.getByRole('status', { name: 'Loading products' })).toBeInTheDocument()
    expect(await screen.findByText('No products found')).toBeInTheDocument()
  })

  it('shows an error banner with retry when the list request fails', async () => {
    server.use(http.get('*/api/v1/products', () => HttpResponse.json(
      { success: false, message: 'Unable to load products', data: null, timestamp: '' },
      { status: 500 },
    )))

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load products')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('renders product rows with formatted price, category, status and primary image', async () => {
    server.use(http.get('*/api/v1/products', () => HttpResponse.json(apiResponse({
      content: [product()], page: 0, size: 10, totalElements: 1, totalPages: 1,
    }))))

    renderPage()

    const row = await screen.findByRole('row', { name: /Headphones/ })
    expect(within(row).getByText('€49.99')).toBeInTheDocument()
    expect(within(row).getByText('Electronics')).toBeInTheDocument()
    expect(within(row).getByText('Active')).toBeInTheDocument()
    expect(within(row).getByRole('img', { name: 'Headphones' })).toHaveAttribute('src', 'https://example.com/a.jpg')
  })

  it('hides edit and delete actions for a non-admin session', async () => {
    useAuthStore.getState().clearToken()
    useAuthStore.getState().setToken(makeToken(['USER']))
    server.use(http.get('*/api/v1/products', () => HttpResponse.json(apiResponse({
      content: [product()], page: 0, size: 10, totalElements: 1, totalPages: 1,
    }))))

    renderPage()

    const row = await screen.findByRole('row', { name: /Headphones/ })
    expect(within(row).queryByRole('button', { name: 'Edit Headphones' })).not.toBeInTheDocument()
    expect(within(row).queryByRole('button', { name: 'Delete Headphones' })).not.toBeInTheDocument()
  })

  it('omits unset filters from the request and sends set filters as params', async () => {
    let lastSearch: URLSearchParams | undefined
    server.use(http.get('*/api/v1/products', ({ request }) => {
      lastSearch = new URL(request.url).searchParams
      return HttpResponse.json(apiResponse({ content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }))
    }))

    renderPage()
    await screen.findByText('No products found')
    expect(lastSearch?.has('categoryId')).toBe(false)
    expect(lastSearch?.has('productName')).toBe(false)
    expect(lastSearch?.has('minPrice')).toBe(false)
    expect(lastSearch?.has('maxPrice')).toBe(false)

    await userEvent.type(screen.getByLabelText('Filter by product name'), 'phone')
    await waitFor(() => expect(lastSearch?.get('productName')).toBe('phone'))

    await userEvent.selectOptions(screen.getByLabelText('Filter by category'), '1')
    await screen.findByText('No products found')
    expect(lastSearch?.get('categoryId')).toBe('1')

    await userEvent.type(screen.getByLabelText('Min price'), '10')
    await screen.findByText('No products found')
    expect(lastSearch?.get('minPrice')).toBe('10')

    await userEvent.type(screen.getByLabelText('Max price'), '100')
    await screen.findByText('No products found')
    expect(lastSearch?.get('maxPrice')).toBe('100')
  })

  it('resets to the first page when a filter changes', async () => {
    server.use(http.get('*/api/v1/products', ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get('page') ?? '0')
      return HttpResponse.json(apiResponse({
        content: [product({ id: page + 1 })], page, size: 1, totalElements: 2, totalPages: 2,
      }))
    }))

    renderPage()
    await screen.findByRole('row', { name: /Headphones/ })
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(screen.getByText('Page 2 of 2')).toBeInTheDocument())

    await userEvent.selectOptions(screen.getByLabelText('Filter by category'), '1')

    expect(await screen.findByText('Page 1 of 2')).toBeInTheDocument()
  })

  it('shows a delete rejection inline and keeps the product row', async () => {
    server.use(
      http.get('*/api/v1/products', () => HttpResponse.json(apiResponse({
        content: [product()], page: 0, size: 10, totalElements: 1, totalPages: 1,
      }))),
      http.delete('*/api/v1/products/1', () => HttpResponse.json(
        { success: false, message: 'Unable to delete this product', data: null, timestamp: '' },
        { status: 500 },
      )),
    )

    renderPage()

    await screen.findByRole('row', { name: /Headphones/ })
    await userEvent.click(screen.getByRole('button', { name: 'Delete Headphones' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to delete this product')
    expect(screen.getByText('Headphones')).toBeInTheDocument()
  })
})
