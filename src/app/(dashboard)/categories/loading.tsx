import { LoadingSpinner } from '@/components/ui/LoadingSpinner'

/** Render route-level categories loading UI.
 * @returns Categories loading state
 */
export default function CategoriesLoading(): React.JSX.Element {
  return <LoadingSpinner label="Loading categories" />
}
