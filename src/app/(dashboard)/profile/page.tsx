import ProfilePage from '@/features/auth/pages/ProfilePage'

/**
 * Render the profile route through a thin App Router wrapper.
 * WHY route files should remain server-side and keep feature UI modular.
 * @returns Profile feature page
 */
export default function ProfileRoute(): React.JSX.Element {
  return <ProfilePage />
}
