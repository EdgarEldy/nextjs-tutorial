import { LoadingSpinner } from '@/components/ui/LoadingSpinner'

/** Render route-level customers loading UI.
 * @returns Customers loading state
 */
export default function CustomersLoading(): React.JSX.Element {
  return <LoadingSpinner label="Loading customers" />
}
