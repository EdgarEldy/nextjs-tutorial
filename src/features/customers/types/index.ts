/**
 * Customer types.
 *
 * `CustomerRequest`, `OrderedProductResponse` and `CustomerResponse` mirror
 * the contract's Customers section exactly (same field names, same
 * snake_case). `CustomerOrderResponse`, `CustomerOrderItemResponse` and
 * `CustomerOrderProduct` are a deliberately trimmed, feature-local mirror of
 * the Orders section's `OrderResponse`/`OrderItemResponse`/`ProductResponse`:
 * feature/orders has not been implemented yet and owns the canonical order
 * types, but `GET /customers/{id}/orders` already returns that shape today.
 * This is the same duplication pattern `src/features/products/types/index.ts`
 * documents for the category/product overlap, and for the same reason:
 * changing it later, once feature/orders exists, is a non-behavioural rename
 * that isn't worth blocking this branch on.
 */

/** Contract-aligned customer payload for create and update requests. */
export interface CustomerRequest {
  first_name: string
  last_name: string
  telephone: string
  email: string
  address: string
}

/** One ordered product line on a customer, one entry per order.
 * If the same product is ordered twice, two entries appear with separate
 * `order_id` values -- never deduplicate or key a list by `product_id` here.
 */
export interface OrderedProductResponse {
  order_id: number
  product_id: number
  product_name: string
  unit_price: number
  quantity: number
  total: number
}

/** Customer response returned by the backend, including order history
 * rolled up into `products` and the server-computed `total`.
 * A customer without any order has an empty `products` array and `total` 0.
 */
export interface CustomerResponse extends CustomerRequest {
  id: number
  products: OrderedProductResponse[]
  total: number
}

/** Order status, mirrored from the contract's Orders section. */
export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED'

/** One line item on an order, trimmed to the fields the order-history table
 * displays. */
export interface CustomerOrderItemResponse {
  id: number
  product_id: number
  product_name: string
  unit_price: number
  quantity: number
  subtotal: number
}

/** Minimal product shape embedded in an order, trimmed to the fields the
 * order-history table displays. feature/orders owns the full
 * `ProductResponse` shape. */
export interface CustomerOrderProduct {
  id: number
  product_name: string
  unit_price: number
}

/** One order in a customer's paginated order history
 * (`GET /customers/{id}/orders`).
 *
 * `product` tolerates null even though the contract describes it as
 * non-null: the README's Orders section notes the backend has sometimes
 * returned null for this field, so callers must render a fallback instead
 * of crashing.
 */
export interface CustomerOrderResponse {
  id: number
  order_number: string
  status: OrderStatus
  product: CustomerOrderProduct | null
  quantity: number
  total_amount: number
  items: CustomerOrderItemResponse[]
}
