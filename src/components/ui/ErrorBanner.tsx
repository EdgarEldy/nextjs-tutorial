/**
 * ErrorBanner: inline error display with optional retry action.
 *
 * WHY a shared ErrorBanner?
 * Every list and detail page must handle the error state explicitly. Without
 * a shared component each page would inline its own styled error area, leading
 * to inconsistency and missing retry buttons. This component provides the
 * standard error state required by the tutorial spec.
 *
 * The retry callback is optional because some error kinds (UNAUTHENTICATED,
 * FORBIDDEN) have no sensible retry: the user needs to log in or navigate away.
 * For those, omit onRetry and only the error message is shown.
 *
 * @returns {React.JSX.Element} Error banner or empty fragment when error is falsy
 */

import { AlertCircle, RefreshCcw } from 'lucide-react'
import type { AppError } from '@/types/api'
import { Button } from '@/components/ui/button'

/** Props for ErrorBanner. */
interface ErrorBannerProps {
  /**
   * The error to display. Accepts AppError, plain Error or any unknown thrown
   * value. When null or undefined, the component renders nothing.
   */
  error: AppError | Error | unknown
  /**
   * Optional retry callback. When provided a "Try again" button is shown.
   * Typically pass `() => void refetch()` from useQuery.
   */
  onRetry?: () => void
}

/**
 * Extract a user-readable message from any error value.
 *
 * @param error - Any error value caught from TanStack Query or a thrown expression
 * @returns User-facing message string
 */
function getErrorMessage(error: unknown): string {
  if (error === null || error === undefined) return 'An unexpected error occurred.'
  // Both AppError and plain Error carry a string 'message' property.
  if (typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message
  }
  return 'An unexpected error occurred.'
}

/**
 * Inline error banner with an alert icon, error message and optional retry.
 *
 * @param props.error - Any error value; nothing is rendered when falsy
 * @param props.onRetry - Optional retry handler; shows a "Try again" button when present
 * @returns {React.JSX.Element} Error banner or empty fragment
 */
export function ErrorBanner({ error, onRetry }: ErrorBannerProps): React.JSX.Element {
  if (!error) return <></>

  const message = getErrorMessage(error)

  return (
    <div
      className="flex flex-col gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4"
      role="alert"
    >
      <div className="flex items-start gap-3">
        {/* AlertCircle gives the user an immediate visual cue that this is an error state. */}
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
        <p className="text-sm text-destructive">{message}</p>
      </div>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="self-start"
        >
          <RefreshCcw className="h-4 w-4" />
          Try again
        </Button>
      )}
    </div>
  )
}
