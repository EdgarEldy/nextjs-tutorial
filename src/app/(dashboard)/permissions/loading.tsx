import { LoadingSpinner } from '@/components/ui/LoadingSpinner'

/** Render route-level permissions loading UI.
 * @returns Permissions loading state
 */
export default function PermissionsLoading(): React.JSX.Element {
  return <LoadingSpinner label="Loading permissions" />
}
