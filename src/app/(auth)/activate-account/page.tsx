import ActivateAccountPage from '@/features/auth/pages/ActivateAccountPage'

/**
 * Render the activation route through a thin App Router wrapper.
 * WHY route files should remain server-side and keep feature UI modular.
 * @returns Activation feature page
 */
export default function ActivateAccountRoute(): React.JSX.Element {
  return <ActivateAccountPage />
}
