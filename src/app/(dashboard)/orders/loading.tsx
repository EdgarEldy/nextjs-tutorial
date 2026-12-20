import { LoadingSpinner } from '@/components/ui/LoadingSpinner'

/** Render route-level orders loading UI.
 * @returns Orders loading state
 */
export default function OrdersLoading(): React.JSX.Element {
  return <LoadingSpinner label="Loading orders" />
}
