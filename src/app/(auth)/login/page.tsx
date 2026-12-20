import LoginPage from '@/features/auth/pages/LoginPage'

/**
 * Render the login route through a thin App Router wrapper.
 * WHY route files should remain server-side and keep feature UI modular.
 * @returns Login feature page
 */
export default function LoginRoute(): React.JSX.Element {
  return <LoginPage />
}
