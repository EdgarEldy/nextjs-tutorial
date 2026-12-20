import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import { http, HttpResponse, delay } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import ProductDetailPage from './ProductDetailPage'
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
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'product-detail-test',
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
      <ProductDetailPage id={id} />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  useAuthStore.getState().clearToken()
  useAuthStore.getState().setToken(makeToken())
})

describe('ProductDetailPage', () => {
  it('shows a not-found empty state for a non-numeric id without calling the API', () => {
    renderPage('not-a-number')
    expect(screen.getByText('Product not found')).toBeInTheDocument()
    expect(screen.getByText('No product exists for this link.')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Back to products/ })[0]).toHaveAttribute('href', '/products')
  })

  it('shows a loading state before the product resolves', async () => {
    server.use(http.get('*/api/v1/products/1', async () => {
      await delay(50)
      return HttpResponse.json(apiResponse({
        id: 1, product_name: 'Headphones', unit_price: 49.99, description: '',
        active: true, category_id: 1, category_name: 'Electronics', images: [],
      }))
    }))

    renderPage('1')

    expect(screen.getByRole('status', { name: 'Loading product' })).toBeInTheDocument()
    expect(await screen.findByText('Headphones')).toBeInTheDocument()
  })

  it('shows a not-found empty state when the backend returns a 404', async () => {
    server.use(http.get('*/api/v1/products/1', () => HttpResponse.json(
      { success: false, message: 'Product not found', data: null, timestamp: '' },
      { status: 404 },
    )))

    renderPage('1')

    expect(await screen.findByText('Product not found')).toBeInTheDocument()
    expect(screen.getByText('This product may have been removed.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })

  it('shows an error banner with retry when the detail request fails for a non-404 reason', async () => {
    server.use(http.get('*/api/v1/products/1', () => HttpResponse.json(
      { success: false, message: 'Unable to load this product', data: null, timestamp: '' },
      { status: 500 },
    )))

    renderPage('1')

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load this product')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('shows an empty-images message when the product has no images', async () => {
    server.use(http.get('*/api/v1/products/1', () => HttpResponse.json(apiResponse({
      id: 1, product_name: 'Headphones', unit_price: 49.99, description: 'Wireless over-ear',
      active: true, category_id: 1, category_name: 'Electronics', images: [],
    }))))

    renderPage('1')

    expect(await screen.findByText('No images for this product.')).toBeInTheDocument()
    expect(screen.getByText('Wireless over-ear')).toBeInTheDocument()
    expect(screen.getByText('Active')).toBeInTheDocument()
  })

  it('renders the full image gallery with the primary image first and labeled', async () => {
    server.use(http.get('*/api/v1/products/1', () => HttpResponse.json(apiResponse({
      id: 1, product_name: 'Headphones', unit_price: 49.99, description: '',
      active: false, category_id: 1, category_name: 'Electronics',
      images: [
        { id: 1, image_url: 'https://example.com/side.jpg', alt_text: 'Side view', is_primary: false, display_order: 0 },
        { id: 2, image_url: 'https://example.com/front.jpg', alt_text: 'Front view', is_primary: true, display_order: 1 },
      ],
    }))))

    renderPage('1')

    const images = await screen.findAllByRole('img')
    expect(images[0]).toHaveAttribute('alt', 'Front view')
    expect(images[1]).toHaveAttribute('alt', 'Side view')
    expect(screen.getByText('Primary image')).toBeInTheDocument()
    expect(screen.getByText('Inactive')).toBeInTheDocument()
  })
})
