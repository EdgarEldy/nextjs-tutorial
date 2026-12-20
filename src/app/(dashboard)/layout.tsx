/**
 * Dashboard layout: wraps all authenticated dashboard pages in the Shell.
 *
 * WHY a Server Component layout?
 * This layout is a Server Component: it renders a single import and passes
 * children through. All interactive behaviour (sidebar, theme toggle, user menu,
 * auth guards) lives inside the Shell Client Component. The layout itself needs
 * no state, no effects and no browser APIs, so it stays on the server.
 *
 * WHY a route group (dashboard)?
 * The (dashboard) group lets all admin pages share the Shell layout without
 * '(dashboard)' appearing in any URL. /categories, /products, /orders etc. all
 * render under this layout and their URLs remain clean.
 *
 * WHY no ProtectedRoute here?
 * ProtectedRoute is a Client Component that reads localStorage. Wrapping it here
 * would force this layout to become a Client Component, losing the Server Component
 * benefit. Each page's thin wrapper (or feature Client Component) is responsible
 * for rendering ProtectedRoute around its own content.
 */

import type { ReactNode } from 'react'
import { Shell } from '@/components/layout/Shell'

/** Props for DashboardLayout. */
interface DashboardLayoutProps {
  children: ReactNode
}

/**
 * Persistent Shell wrapper for all dashboard routes.
 *
 * @param props.children - The active page content matched by the router
 * @returns {React.JSX.Element} Shell with the matched page as its content
 */
export default function DashboardLayout({ children }: DashboardLayoutProps): React.JSX.Element {
  return <Shell>{children}</Shell>
}
