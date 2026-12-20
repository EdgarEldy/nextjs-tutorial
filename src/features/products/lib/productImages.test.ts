import { describe, expect, it } from 'vitest'
import { getPrimaryImage, sortProductImages } from './productImages'
import type { ProductImageResponse } from '@/features/products/types'

function image(overrides: Partial<ProductImageResponse>): ProductImageResponse {
  return {
    id: 1,
    image_url: 'https://example.com/a.jpg',
    alt_text: 'Product photo',
    is_primary: false,
    display_order: 0,
    ...overrides,
  }
}

describe('getPrimaryImage', () => {
  it('returns undefined for an empty list', () => {
    expect(getPrimaryImage([])).toBeUndefined()
  })

  it('returns the image flagged is_primary regardless of display_order', () => {
    const images = [
      image({ id: 1, display_order: 0 }),
      image({ id: 2, display_order: 1, is_primary: true }),
    ]
    expect(getPrimaryImage(images)?.id).toBe(2)
  })

  it('falls back to the lowest display_order when no image is flagged primary', () => {
    const images = [
      image({ id: 1, display_order: 2 }),
      image({ id: 2, display_order: 0 }),
      image({ id: 3, display_order: 1 }),
    ]
    expect(getPrimaryImage(images)?.id).toBe(2)
  })
})

describe('sortProductImages', () => {
  it('places the primary image first, then orders the rest by display_order', () => {
    const images = [
      image({ id: 1, display_order: 2 }),
      image({ id: 2, display_order: 0, is_primary: true }),
      image({ id: 3, display_order: 1 }),
    ]
    expect(sortProductImages(images).map((i) => i.id)).toEqual([2, 3, 1])
  })

  it('does not mutate the input array', () => {
    const images = [image({ id: 1, display_order: 1 }), image({ id: 2, display_order: 0 })]
    const original = [...images]
    sortProductImages(images)
    expect(images).toEqual(original)
  })
})
