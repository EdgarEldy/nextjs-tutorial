import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import {
  createCategory,
  deleteCategory,
  getCategories,
  getCategory,
  updateCategory,
} from './categories.service'

const server = setupServer()

beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function apiResponse<T>(data: T) {
  return { success: true, message: 'OK', data, timestamp: '' }
}

describe('categories service', () => {
  it('fetches the category list without an Authorization header', async () => {
    server.use(http.get('*/api/v1/categories', ({ request }) => {
      expect(request.headers.get('authorization')).toBeNull()
      return HttpResponse.json(apiResponse({
        content: [{
          id: 1,
          category_name: 'Electronics',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
          products: [],
        }],
        page: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1,
      }))
    }))

    await expect(getCategories({ page: 0, size: 10 })).resolves
      .toMatchObject({ content: [{ category_name: 'Electronics', products: [] }] })
  })

  it('fetches one category detail with products filled in, also without auth', async () => {
    server.use(http.get('*/api/v1/categories/1', ({ request }) => {
      expect(request.headers.get('authorization')).toBeNull()
      return HttpResponse.json(apiResponse({
        id: 1,
        category_name: 'Electronics',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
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
      }))
    }))

    await expect(getCategory(1)).resolves.toMatchObject({
      category_name: 'Electronics',
      products: [{ product_name: 'Headphones' }],
    })
  })

  it('creates, updates and deletes through the authenticated client', async () => {
    server.use(
      http.post('*/api/v1/categories', async ({ request }) => {
        expect(request.headers.get('authorization')).toBe('Bearer test-token')
        await expect(request.json()).resolves.toEqual({ category_name: 'Books' })
        return HttpResponse.json(apiResponse({
          id: 2, category_name: 'Books', created_at: '', updated_at: '', products: [],
        }))
      }),
      http.put('*/api/v1/categories/2', async ({ request }) => {
        expect(request.headers.get('authorization')).toBe('Bearer test-token')
        await expect(request.json()).resolves.toEqual({ category_name: 'Books & Media' })
        return HttpResponse.json(apiResponse({
          id: 2, category_name: 'Books & Media', created_at: '', updated_at: '', products: [],
        }))
      }),
      http.delete('*/api/v1/categories/2', ({ request }) => {
        expect(request.headers.get('authorization')).toBe('Bearer test-token')
        return HttpResponse.json(apiResponse(null))
      }),
    )

    localStorage.setItem('token', 'test-token')
    await expect(createCategory({ category_name: 'Books' })).resolves
      .toMatchObject({ id: 2, category_name: 'Books' })
    await expect(updateCategory(2, { category_name: 'Books & Media' })).resolves
      .toMatchObject({ category_name: 'Books & Media' })
    await expect(deleteCategory(2)).resolves.toBeUndefined()
  })

  it('rejects deletion with the backend 422 message when products remain', async () => {
    server.use(http.delete('*/api/v1/categories/3', () => HttpResponse.json(
      {
        success: false,
        message: 'Category still has products',
        data: null,
        timestamp: '',
      },
      { status: 422 },
    )))

    localStorage.setItem('token', 'test-token')
    await expect(deleteCategory(3)).rejects.toMatchObject({
      kind: 'BUSINESS_RULE',
      message: 'Category still has products',
    })
  })
})
