import ProductsPage from '@/features/products/pages/ProductsPage'

/**
 * Render the products route through a thin App Router server wrapper.
 * @returns Products feature page
 */
export default function ProductsRoute(): React.JSX.Element {
  return <ProductsPage />
}
