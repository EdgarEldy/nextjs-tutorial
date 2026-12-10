import { LoadingSpinner } from '@/components/ui/LoadingSpinner'

/** Render route-level roles loading UI.
 * @returns Roles loading state
 */
export default function RolesLoading(): React.JSX.Element {
  return <LoadingSpinner label="Loading roles" />
}
