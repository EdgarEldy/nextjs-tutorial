import { LoadingSpinner } from '@/components/ui/LoadingSpinner'

/** Render route-level users loading UI.
 * @returns Users loading state
 */
export default function UsersLoading(): React.JSX.Element {
  return <LoadingSpinner label="Loading users" />
}
