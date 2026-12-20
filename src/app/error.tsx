'use client'

/**
 * Root error boundary: catches unhandled errors in any route segment.
 *
 * WHY 'use client'?
 * Next.js App Router error boundaries MUST be Client Components. The error.tsx
 * convention works by wrapping the route segment in a React error boundary.
 * Error boundaries in React can only be class components or, via Next.js, files
 * with the error.tsx convention -- but they still require 'use client' because
 * they receive runtime error objects that only exist on the client.
 *
 * WHY a root-level error.tsx?
 * This file covers any unhandled error that propagates past a feature-level
 * error boundary. It shows a user-friendly message and a retry button instead
 * of a blank screen or an unformatted stack trace.
 *
 * @returns {React.JSX.Element} Error state with retry action
 */

import { useEffect } from 'react'
import { AlertCircle, RefreshCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** Props injected by Next.js into every error.tsx component. */
interface ErrorPageProps {
  /** The error that was thrown. */
  error: Error & { digest?: string }
  /** Provided by Next.js to retry rendering the failed segment. */
  reset: () => void
}

/**
 * Root error boundary component.
 *
 * @param props.error - The error thrown by the failed route segment
 * @param props.reset - Retry callback provided by Next.js
 * @returns {React.JSX.Element} Centered error state with retry button
 */
export default function ErrorPage({ error, reset }: ErrorPageProps): React.JSX.Element {
  useEffect(() => {
    // Log the error so it appears in the browser console and any error tracking.
    console.error('[RootErrorBoundary]', error)
  }, [error])

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <AlertCircle className="h-12 w-12 text-destructive" aria-hidden="true" />
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="max-w-sm text-muted-foreground">
        {error.message ?? 'An unexpected error occurred. Please try again.'}
      </p>
      {/* reset() asks Next.js to re-render the failed route segment from scratch. */}
      <Button onClick={reset} variant="outline">
        <RefreshCcw className="h-4 w-4" />
        Try again
      </Button>
    </div>
  )
}
