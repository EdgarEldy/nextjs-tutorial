import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import { http, HttpResponse, delay } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import CategoryDetailPage from './CategoryDetailPage'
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
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'category-detail-test',
  }
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
  return `${encode({ alg: 'HS256' })}.${encode(payload)}.sig`
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  useAuthStore.getState().clearToken()
  useAuthStore.getState().setToken(makeToken())
})

function renderPage(id: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <CategoryDetailPage id={id} />
    </QueryClientProvider>,
  )
}

describe('CategoryDetailPage', () => {
  it('shows a loading state before the detail request resolves', async () => {
    server.use(http.get('*/api/v1/categories/1', async () => {
      await delay(50)
      return HttpResponse.json(apiResponse({
        id: 1, category_name: 'Electronics', created_at: '', updated_at: '', products: [],
      }))
    }))

    renderPage('1')

    expect(screen.getByRole('status', { name: 'Loading category' })).toBeInTheDocument()
    expect(await screen.findByText('Electronics')).toBeInTheDocument()
  })

  it('shows a not-found empty state for a non-numeric id without calling the API', async () => {
    renderPage('not-a-number')

    expect(await screen.findByText('Category not found')).toBeInTheDocument()
    expect(screen.getByText('No category exists for this link.')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Back to categories/ })[0]).toHaveAttribute('href', '/categories')
  })

  it('shows a not-found empty state when the backend returns a 404', async () => {
    server.use(http.get('*/api/v1/categories/1', () => HttpResponse.json(
      { success: false, message: 'Category not found', data: null, timestamp: '' },
      { status: 404 },
    )))

    renderPage('1')

    expect(await screen.findByText('Category not found')).toBeInTheDocument()
    expect(screen.getByText('This category may have been removed.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })

  it('shows an error banner with retry when the detail request fails for a non-404 reason', async () => {
    server.use(http.get('*/api/v1/categories/1', () => HttpResponse.json(
      { success: false, message: 'Unable to load category', data: null, timestamp: '' },
      { status: 500 },
    )))

    renderPage('1')

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load category')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('shows an empty state when the category has no products', async () => {
    server.use(http.get('*/api/v1/categories/1', () => HttpResponse.json(apiResponse({
      id: 1, category_name: 'Electronics', created_at: '', updated_at: '', products: [],
    }))))

    renderPage('1')

    expect(await screen.findByText('Electronics')).toBeInTheDocument()
    expect(screen.getByText('No products in this category')).toBeInTheDocument()
  })

  it('renders the filled-in products for a category detail', async () => {
    server.use(http.get('*/api/v1/categories/1', () => HttpResponse.json(apiResponse({
      id: 1,
      category_name: 'Electronics',
      created_at: '',
      updated_at: '',
      products: [{
        id: 9,
        product_name: 'Headphones',
        unit_price: 49.99,
        description: 'Wireless',
        active: true,
        category_id: 1,
        category_name: 'Electronics',
        images: [],
      }],
    }))))

    renderPage('1')

    expect(await screen.findByText('Headphones')).toBeInTheDocument()
    expect(screen.getByText('€49.99')).toBeInTheDocument()
    expect(screen.getByText('Active')).toBeInTheDocument()
  })
})
