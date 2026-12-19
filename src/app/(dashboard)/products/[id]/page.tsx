import ProductDetailPage from '@/features/products/pages/ProductDetailPage'

/** Props for the product detail route. `params` is a Promise in this
 * Next.js version and must be awaited before use. */
interface ProductDetailRouteProps {
  params: Promise<{ id: string }>
}

/**
 * Render the product detail route through a thin App Router server wrapper.
 * Awaits the dynamic `id` segment and passes it down as a plain prop so the
 * feature component stays framework-agnostic.
 * @param props Route params promise
 * @returns Product detail feature page
 */
export default async function ProductDetailRoute(
  { params }: ProductDetailRouteProps,
): Promise<React.JSX.Element> {
  const { id } = await params
  return <ProductDetailPage id={id} />
}
