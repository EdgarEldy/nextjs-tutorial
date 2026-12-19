import { LoadingSpinner } from '@/components/ui/LoadingSpinner'

/** Render route-level products loading UI.
 * @returns Products loading state
 */
export default function ProductsLoading(): React.JSX.Element {
  return <LoadingSpinner label="Loading products" />
}
