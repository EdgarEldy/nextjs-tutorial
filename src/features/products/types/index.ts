/**
 * Product types.
 *
 * Mirrors `ProductRequest`, `ProductResponse` and `ProductImageResponse` from
 * `contracts/API_CONTRACT.md` exactly (same field names, same snake_case).
 *
 * WHY not reuse `CategoryProduct` from feature/categories?
 * `src/features/categories/types/index.ts` defines an equivalent shape
 * (`CategoryProduct`/`CategoryProductImage`) because the category detail
 * endpoint embeds products and feature/products had not been implemented
 * yet when that branch was written. That duplicate is intentionally left in
 * place: changing it now would ripple an already-shipped feature branch for
 * no behavioural gain, since both shapes describe the same contract fields.
 */

/** One product image, as returned nested inside a product. */
export interface ProductImageResponse {
  id: number
  image_url: string
  alt_text: string
  is_primary: boolean
  display_order: number
}

/** Contract-aligned product payload for create and update requests.
 * `description` is optional: omit it entirely rather than sending an empty
 * string when the user leaves it blank.
 */
export interface ProductRequest {
  category_id: number
  product_name: string
  unit_price: number
  description?: string
}

/** Product response returned by the backend. */
export interface ProductResponse {
  id: number
  product_name: string
  unit_price: number
  description: string
  active: boolean
  category_id: number
  category_name: string
  images: ProductImageResponse[]
}
