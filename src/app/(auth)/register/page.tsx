import RegisterPage from '@/features/auth/pages/RegisterPage'

/**
 * Render the registration route through a thin App Router wrapper.
 * WHY route files should remain server-side and keep feature UI modular.
 * @returns Registration feature page
 */
export default function RegisterRoute(): React.JSX.Element {
  return <RegisterPage />
}
