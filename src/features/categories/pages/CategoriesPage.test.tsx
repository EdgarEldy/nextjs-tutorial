import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, delay } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import CategoriesPage from './CategoriesPage'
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

function makeToken(roles: string[] = ['ADMIN']): string {
  const payload = {
    sub: 'admin', roles, permissions: [],
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'categories-page-test',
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
      <CategoriesPage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  useAuthStore.getState().clearToken()
  useAuthStore.getState().setToken(makeToken())
})

describe('CategoriesPage', () => {
  it('shows a loading state before the list resolves', async () => {
    server.use(http.get('*/api/v1/categories', async () => {
      await delay(50)
      return HttpResponse.json(apiResponse({
        content: [], page: 0, size: 10, totalElements: 0, totalPages: 0,
      }))
    }))

    renderPage()

    expect(screen.getByRole('status', { name: 'Loading categories' })).toBeInTheDocument()
    expect(await screen.findByText('No categories found')).toBeInTheDocument()
  })

  it('shows an error banner with retry when the list request fails', async () => {
    server.use(http.get('*/api/v1/categories', () => HttpResponse.json(
      { success: false, message: 'Unable to load categories', data: null, timestamp: '' },
      { status: 500 },
    )))

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load categories')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('shows an empty state with a gated create action when there are no categories', async () => {
    server.use(http.get('*/api/v1/categories', () => HttpResponse.json(apiResponse({
      content: [], page: 0, size: 10, totalElements: 0, totalPages: 0,
    }))))

    renderPage()

    expect(await screen.findByText('No categories found')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Create category' }).length).toBeGreaterThan(0)
  })

  it('renders the category rows as data with working row actions', async () => {
    server.use(http.get('*/api/v1/categories', () => HttpResponse.json(apiResponse({
      content: [{
        id: 1, category_name: 'Electronics', created_at: '', updated_at: '', products: [],
      }],
      page: 0, size: 10, totalElements: 1, totalPages: 1,
    }))))

    renderPage()

    const row = await screen.findByRole('row', { name: /Electronics/ })
    expect(within(row).getByRole('link', { name: 'Electronics' })).toHaveAttribute('href', '/categories/1')
    expect(within(row).getByRole('link', { name: 'View Electronics' })).toHaveAttribute('title', 'View Electronics')
    expect(within(row).getByRole('button', { name: 'Edit Electronics' })).toHaveAttribute('title', 'Edit Electronics')
    expect(within(row).getByRole('button', { name: 'Delete Electronics' })).toHaveAttribute('title', 'Delete Electronics')
  })

  it('hides edit and delete actions for a non-admin session', async () => {
    useAuthStore.getState().clearToken()
    useAuthStore.getState().setToken(makeToken(['USER']))
    server.use(http.get('*/api/v1/categories', () => HttpResponse.json(apiResponse({
      content: [{
        id: 1, category_name: 'Electronics', created_at: '', updated_at: '', products: [],
      }],
      page: 0, size: 10, totalElements: 1, totalPages: 1,
    }))))

    renderPage()

    const row = await screen.findByRole('row', { name: /Electronics/ })
    expect(within(row).queryByRole('button', { name: 'Edit Electronics' })).not.toBeInTheDocument()
    expect(within(row).queryByRole('button', { name: 'Delete Electronics' })).not.toBeInTheDocument()
  })

  it('shows a 422 delete rejection inline and keeps the category row', async () => {
    server.use(
      http.get('*/api/v1/categories', () => HttpResponse.json(apiResponse({
        content: [{
          id: 1, category_name: 'Electronics', created_at: '', updated_at: '', products: [],
        }],
        page: 0, size: 10, totalElements: 1, totalPages: 1,
      }))),
      http.delete('*/api/v1/categories/1', () => HttpResponse.json(
        { success: false, message: 'Category still has products', data: null, timestamp: '' },
        { status: 422 },
      )),
    )

    renderPage()

    await screen.findByRole('row', { name: /Electronics/ })
    await userEvent.click(screen.getByRole('button', { name: 'Delete Electronics' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Category still has products')
    expect(screen.getByText('Electronics')).toBeInTheDocument()
  })
})
