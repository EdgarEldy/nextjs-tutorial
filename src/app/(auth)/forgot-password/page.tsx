import ForgotPasswordPage from '@/features/auth/pages/ForgotPasswordPage'

/**
 * Render the forgot-password route through a thin App Router wrapper.
 * WHY route files should remain server-side and keep feature UI modular.
 * @returns Forgot-password feature page
 */
export default function ForgotPasswordRoute(): React.JSX.Element {
  return <ForgotPasswordPage />
}
