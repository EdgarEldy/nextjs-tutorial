/**
 * Product image ordering helpers.
 *
 * WHY dedicated helpers instead of inlining this in each page?
 * Both the products list (thumbnail) and the product detail page (full
 * gallery) need to agree on what "primary image" means. Duplicating the
 * logic in two components risks the two views disagreeing about which image
 * is primary after an edit. Centralising it here also makes the fallback
 * rule unit-testable on its own.
 */

import type { ProductImageResponse } from '@/features/products/types'

/**
 * Pick the primary image for a thumbnail or hero display.
 *
 * The contract's `is_primary` flag is the authoritative signal, but nothing
 * guarantees exactly one image carries it (a backend bug or a bad data import
 * could leave every image with `is_primary: false`, or more than one with
 * `true`). Falling back to the image with the lowest `display_order` keeps
 * the UI deterministic instead of silently rendering nothing.
 *
 * @param images - Product images, in any order
 * @returns The primary image, or `undefined` for an empty list
 */
export function getPrimaryImage(
  images: ProductImageResponse[],
): ProductImageResponse | undefined {
  if (images.length === 0) return undefined
  const flagged = images.find((image) => image.is_primary)
  if (flagged) return flagged
  return [...images].sort((a, b) => a.display_order - b.display_order)[0]
}

/**
 * Order product images for a full gallery display: the primary image first,
 * then every other image by ascending `display_order`.
 *
 * @param images - Product images, in any order
 * @returns A new array; the input array is never mutated
 */
export function sortProductImages(
  images: ProductImageResponse[],
): ProductImageResponse[] {
  return [...images].sort((a, b) => {
    if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1
    return a.display_order - b.display_order
  })
}
