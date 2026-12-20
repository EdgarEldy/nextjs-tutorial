/**
 * Category types.
 *
 * WHY a local product shape instead of importing from features/products?
 * feature/products has not been implemented yet in this branch order, but
 * CategoryResponse.products must already be typed to render the category
 * detail page. CategoryProduct mirrors the ProductResponse fields documented
 * in contracts/API_CONTRACT.md exactly (same field names, same snake_case),
 * so feature/products can later re-export its own ProductResponse here
 * without any shape change rippling through this feature.
 */

/** One product image, as returned nested inside a product. */
export interface CategoryProductImage {
  id: number
  image_url: string
  alt_text: string
  is_primary: boolean
  display_order: number
}

/**
 * Product shape embedded in a category detail response.
 * Mirrors ProductResponse from the API contract.
 */
export interface CategoryProduct {
  id: number
  product_name: string
  unit_price: number
  description: string
  active: boolean
  category_id: number
  category_name: string
  images: CategoryProductImage[]
}

/** Contract-aligned category payload for create and update requests. */
export interface CategoryRequest {
  category_name: string
}

/**
 * Category response returned by the backend.
 *
 * `products` is always an empty array in the paginated list endpoint
 * (`GET /api/v1/categories`) and is only filled in by the detail endpoint
 * (`GET /api/v1/categories/{id}`).
 */
export interface CategoryResponse {
  id: number
  category_name: string
  created_at: string
  updated_at: string
  products: CategoryProduct[]
}
