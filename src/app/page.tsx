'use client'

/**
 * Dashboard home route: the application's landing page after login.
 *
 * WHY is this file outside the (dashboard) route group?
 * The (dashboard) route group layout wraps routes INSIDE its folder. The URL
 * segment '/' sits at the root, not inside (dashboard). To give the home page
 * the same Shell layout as the rest of the dashboard, Shell is rendered
 * directly here rather than relying on the layout hierarchy.
 *
 * WHY 'use client'?
 * This page renders ProtectedRoute, which uses useEffect and useRouter -- hooks
 * that require a Client Component boundary.
 *
 * NOTE: This scaffold will be replaced with the actual DashboardPage component
 * in the feature/dashboard branch.
 */

import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { Shell } from '@/components/layout/Shell'

/**
 * Dashboard home page rendered at the root URL '/'.
 *
 * @returns {React.JSX.Element} Auth-guarded Shell with placeholder dashboard content
 */
export default function DashboardHomePage(): React.JSX.Element {
  return (
    <ProtectedRoute>
      <Shell>
        {/* Placeholder: the feature/dashboard branch replaces this content. */}
        <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-2 text-center sm:px-6">
          <span className="text-5xl">📊</span>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-muted-foreground">
            Metrics and charts coming in <code className="font-mono">feature/dashboard</code>.
          </p>
        </div>
      </Shell>
    </ProtectedRoute>
  )
}
