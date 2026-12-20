'use client'

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/button'
import { useProduct } from '@/features/products/api/useProducts'
import { sortProductImages } from '@/features/products/lib/productImages'
import { formatMoney } from '@/lib/utils'

/** Props for ProductDetailPage. */
interface ProductDetailPageProps {
  /** Raw `id` route param. Parsed and validated before querying. */
  id: string
}

/** Render the protected product detail route.
 * Any authenticated user can view a product; create/edit/delete stay
 * ADMIN-gated on the products list page, matching the categories pattern.
 * @param props Route id param
 * @returns Product detail route content
 */
export default function ProductDetailPage({ id }: ProductDetailPageProps): React.JSX.Element {
  return (
    <ProtectedRoute>
      <ProductDetailContent id={id} />
    </ProtectedRoute>
  )
}

/** Read and render one product with its full image gallery.
 * @param props Route id param
 * @returns Product detail content
 */
function ProductDetailContent({ id }: ProductDetailPageProps): React.JSX.Element {
  const productId = Number(id)
  const isValidId = Number.isInteger(productId) && productId > 0
  const productQuery = useProduct(productId)
  const notFound = isProductNotFound(productQuery.error)

  const backAction = (
    <Button asChild size="sm" variant="outline">
      <Link href="/products">
        <ArrowLeft /> Back to products
      </Link>
    </Button>
  )

  return (
    <div>
      <Button type="button" variant="ghost" size="sm" asChild className="mb-4">
        <Link href="/products">
          <ArrowLeft /> Back to products
        </Link>
      </Button>

      {!isValidId && (
        <EmptyState
          title="Product not found"
          description="No product exists for this link."
          action={backAction}
        />
      )}
      {isValidId && productQuery.isPending && <LoadingSpinner label="Loading product" />}
      {isValidId && productQuery.isError && notFound && (
        <EmptyState
          title="Product not found"
          description="This product may have been removed."
          action={backAction}
        />
      )}
      {isValidId && productQuery.isError && !notFound && (
        <ErrorBanner error={productQuery.error} onRetry={() => void productQuery.refetch()} />
      )}
      {isValidId && productQuery.data && (
        <>
          <PageHeader
            title={productQuery.data.product_name}
            description={`${productQuery.data.category_name} -- ${formatMoney(productQuery.data.unit_price)}`}
          />

          <div className="mb-6 flex flex-wrap items-center gap-3">
            <span className={productQuery.data.active ? 'text-emerald-600' : 'text-muted-foreground'}>
              {productQuery.data.active ? 'Active' : 'Inactive'}
            </span>
          </div>

          {productQuery.data.description && (
            <p className="mb-6 max-w-2xl text-sm text-muted-foreground">{productQuery.data.description}</p>
          )}

          {productQuery.data.images.length === 0 && (
            <p className="text-sm text-muted-foreground">No images for this product.</p>
          )}
          {productQuery.data.images.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {sortProductImages(productQuery.data.images).map((image) => (
                <figure key={image.id} className="overflow-hidden rounded-lg border bg-card">
                  {/* eslint-disable-next-line @next/next/no-img-element -- product photos come from an
                      arbitrary backend-supplied URL; next/image would require an unbounded
                      remotePatterns allowlist for a domain this frontend does not control. */}
                  <img
                    src={image.image_url}
                    alt={image.alt_text}
                    className="aspect-square w-full object-cover"
                  />
                  {image.is_primary && (
                    <figcaption className="px-2 py-1 text-xs font-medium text-muted-foreground">
                      Primary image
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

/**
 * Detect a 404 product lookup without an unsafe cast.
 * @param error Unknown TanStack query error
 * @returns True when the error is a 404 NOT_FOUND AppError
 */
function isProductNotFound(error: unknown): boolean {
  if (error === null || typeof error !== 'object') return false
  if (!('kind' in error) || error.kind !== 'NOT_FOUND') return false
  if (!('status' in error) || error.status !== 404) return false
  return true
}
