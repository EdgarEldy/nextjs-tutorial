import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import {
  buildProductParams,
  createProduct,
  deleteProduct,
  getProduct,
  getProducts,
  updateProduct,
} from './products.service'

const server = setupServer()

beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function apiResponse<T>(data: T) {
  return { success: true, message: 'OK', data, timestamp: '' }
}

function product(overrides: Partial<Parameters<typeof apiResponse>[0]> = {}) {
  return {
    id: 9,
    product_name: 'Headphones',
    unit_price: 49.99,
    description: 'Wireless',
    active: true,
    category_id: 1,
    category_name: 'Electronics',
    images: [],
    ...overrides,
  }
}

describe('buildProductParams', () => {
  it('omits every empty or undefined filter', () => {
    expect(buildProductParams({ page: 0, size: 10 })).toEqual({ page: 0, size: 10 })
    expect(buildProductParams({
      page: 0, size: 10, productName: '   ', categoryId: undefined, minPrice: undefined, maxPrice: undefined,
    })).toEqual({ page: 0, size: 10 })
  })

  it('keeps only the filters that are actually set, trimming the name', () => {
    expect(buildProductParams({
      page: 1, size: 20, sort: 'unitPrice,asc', categoryId: 3, productName: '  mouse  ', minPrice: 10, maxPrice: 50,
    })).toEqual({
      page: 1, size: 20, sort: 'unitPrice,asc', categoryId: 3, productName: 'mouse', minPrice: 10, maxPrice: 50,
    })
  })
})

describe('products service', () => {
  it('fetches the product list without an Authorization header and without empty filter params', async () => {
    server.use(http.get('*/api/v1/products', ({ request }) => {
      expect(request.headers.get('authorization')).toBeNull()
      const url = new URL(request.url)
      expect(url.searchParams.has('categoryId')).toBe(false)
      expect(url.searchParams.has('productName')).toBe(false)
      expect(url.searchParams.has('minPrice')).toBe(false)
      expect(url.searchParams.has('maxPrice')).toBe(false)
      return HttpResponse.json(apiResponse({
        content: [product()], page: 0, size: 10, totalElements: 1, totalPages: 1,
      }))
    }))

    await expect(getProducts({ page: 0, size: 10, productName: '' })).resolves
      .toMatchObject({ content: [{ product_name: 'Headphones' }] })
  })

  it('forwards set filters as query params', async () => {
    server.use(http.get('*/api/v1/products', ({ request }) => {
      const url = new URL(request.url)
      expect(url.searchParams.get('categoryId')).toBe('1')
      expect(url.searchParams.get('productName')).toBe('phone')
      expect(url.searchParams.get('minPrice')).toBe('10')
      expect(url.searchParams.get('maxPrice')).toBe('100')
      return HttpResponse.json(apiResponse({
        content: [], page: 0, size: 10, totalElements: 0, totalPages: 0,
      }))
    }))

    await getProducts({
      page: 0, size: 10, categoryId: 1, productName: 'phone', minPrice: 10, maxPrice: 100,
    })
  })

  it('fetches one product detail, also without auth', async () => {
    server.use(http.get('*/api/v1/products/9', ({ request }) => {
      expect(request.headers.get('authorization')).toBeNull()
      return HttpResponse.json(apiResponse(product()))
    }))

    await expect(getProduct(9)).resolves.toMatchObject({ product_name: 'Headphones' })
  })

  it('creates, updates and deletes through the authenticated client', async () => {
    server.use(
      http.post('*/api/v1/products', async ({ request }) => {
        expect(request.headers.get('authorization')).toBe('Bearer test-token')
        await expect(request.json()).resolves.toEqual({
          category_id: 1, product_name: 'Keyboard', unit_price: 29.99,
        })
        return HttpResponse.json(apiResponse(product({ id: 10, product_name: 'Keyboard', unit_price: 29.99 })))
      }),
      http.put('*/api/v1/products/10', async ({ request }) => {
        expect(request.headers.get('authorization')).toBe('Bearer test-token')
        await expect(request.json()).resolves.toEqual({
          category_id: 1, product_name: 'Mechanical keyboard', unit_price: 39.99,
        })
        return HttpResponse.json(apiResponse(product({ id: 10, product_name: 'Mechanical keyboard', unit_price: 39.99 })))
      }),
      http.delete('*/api/v1/products/10', ({ request }) => {
        expect(request.headers.get('authorization')).toBe('Bearer test-token')
        return HttpResponse.json(apiResponse(null))
      }),
    )

    localStorage.setItem('token', 'test-token')
    await expect(createProduct({ category_id: 1, product_name: 'Keyboard', unit_price: 29.99 })).resolves
      .toMatchObject({ product_name: 'Keyboard' })
    await expect(updateProduct(10, { category_id: 1, product_name: 'Mechanical keyboard', unit_price: 39.99 })).resolves
      .toMatchObject({ product_name: 'Mechanical keyboard' })
    await expect(deleteProduct(10)).resolves.toBeUndefined()
  })

  it('rejects creation with a NOT_FOUND error when the category does not exist', async () => {
    server.use(http.post('*/api/v1/products', () => HttpResponse.json(
      { success: false, message: 'Category not found', data: null, timestamp: '' },
      { status: 404 },
    )))

    localStorage.setItem('token', 'test-token')
    await expect(createProduct({ category_id: 999, product_name: 'Ghost', unit_price: 1 })).rejects
      .toMatchObject({ kind: 'NOT_FOUND', message: 'Category not found' })
  })

  it('rejects an update with a CONFLICT error when the product changed elsewhere', async () => {
    server.use(http.put('*/api/v1/products/10', () => HttpResponse.json(
      { success: false, message: 'Product was modified by someone else', data: null, timestamp: '' },
      { status: 409 },
    )))

    localStorage.setItem('token', 'test-token')
    await expect(updateProduct(10, { category_id: 1, product_name: 'Keyboard', unit_price: 29.99 })).rejects
      .toMatchObject({ kind: 'CONFLICT', message: 'Product was modified by someone else' })
  })
})
