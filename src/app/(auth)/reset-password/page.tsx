import ResetPasswordPage from '@/features/auth/pages/ResetPasswordPage'

/**
 * Render the reset-password route through a thin App Router wrapper.
 * WHY route files should remain server-side and keep feature UI modular.
 * @returns Reset-password feature page
 */
export default function ResetPasswordRoute(): React.JSX.Element {
  return <ResetPasswordPage />
}
