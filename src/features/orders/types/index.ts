/**
 * Order and cart types.
 *
 * Mirrors `OrderStatus`, `OrderRequest`, `OrderStatusUpdateRequest`,
 * `OrderCustomerResponse`, `OrderItemResponse`, `OrderResponse`,
 * `CartItemRequest`, `CartItemUpdateRequest`, `CartItemResponse` and
 * `CartResponse` from `contracts/API_CONTRACT.md` exactly (same field names,
 * same snake_case).
 *
 * WHY import `CustomerRequest` from `feature/customers` and `ProductResponse`
 * from `feature/products` instead of duplicating those shapes locally, the
 * way `feature/customers` duplicates a trimmed order shape?
 * That duplication exists in `feature/customers` because feature/orders had
 * not been implemented yet when that branch was written. Here, both owning
 * features already exist on this branch's history, so there is no "not
 * implemented yet" reason to duplicate -- reusing the real types keeps this
 * feature the single canonical home for `OrderResponse` while matching the
 * contract's `customer: OrderCustomerResponse` / `product: ProductResponse`
 * shapes exactly.
 *
 * The contract describes `customer` and `product` as non-null, but the
 * README's Orders section notes the backend has sometimes returned `null`
 * for either. Both are typed nullable here; every renderer must fall back
 * (e.g. "Unknown customer" / "Unknown product") instead of crashing. This
 * tolerance does not change the contractual model.
 */
import type { CustomerRequest } from '@/features/customers/types'
import type { ProductResponse } from '@/features/products/types'

/** Order lifecycle status. */
export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED'

/** Contract-aligned payload for the admin direct-edit endpoint
 * (`PUT /api/v1/orders/{id}`). Unlike checkout, this is not cart-driven: it
 * replaces the order's customer, product and quantity directly.
 */
export interface OrderRequest {
  customer_id: number
  product_id: number
  quantity: number
}

/** Payload for the admin status-update endpoint
 * (`PATCH /api/v1/orders/{id}/status`). */
export interface OrderStatusUpdateRequest {
  status: OrderStatus
}

/** Customer fields embedded in an order response. Same shape as
 * `CustomerRequest` plus the customer's `id`. */
export interface OrderCustomerResponse extends CustomerRequest {
  id: number
}

/** One line item on an order. An order created by cart checkout can carry
 * one item per distinct product that was in the cart at checkout time. */
export interface OrderItemResponse {
  id: number
  product_id: number
  product_name: string
  unit_price: number
  quantity: number
  subtotal: number
}

/** Order response returned by the backend.
 *
 * `customer` and `product` tolerate `null` even though the contract
 * describes both as non-null -- see the module doc comment above. The order
 * total field is always `total_amount`; never rename or alias it to `total`
 * (that name is reserved for the cart's own pre-checkout running total, see
 * `CartResponse` below).
 */
export interface OrderResponse {
  id: number
  order_number: string
  status: OrderStatus
  customer: OrderCustomerResponse | null
  product: ProductResponse | null
  quantity: number
  total_amount: number
  items: OrderItemResponse[]
}

/** Payload to add a product to the cart (`POST /api/v1/cart/items`). */
export interface CartItemRequest {
  product_id: number
  quantity: number
}

/** Payload to change a cart item's quantity
 * (`PATCH /api/v1/cart/items/{itemId}`). */
export interface CartItemUpdateRequest {
  quantity: number
}

/** One line item in the current cart. */
export interface CartItemResponse {
  id: number
  product_id: number
  product_name: string
  unit_price: number
  quantity: number
  subtotal: number
}

/** The current cart response.
 *
 * `total` is the cart's own running total, computed client-visibly before
 * checkout. It is an estimate only: display it labeled as such, and never
 * confuse it with an order's server-authoritative `total_amount`, which is
 * only known once `POST /api/v1/orders` creates the order.
 */
export interface CartResponse {
  id: number
  items: CartItemResponse[]
  total: number
}
