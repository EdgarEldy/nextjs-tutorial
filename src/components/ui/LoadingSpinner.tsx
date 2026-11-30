/**
 * LoadingSpinner: visual loading indicator used across all feature pages.
 *
 * WHY a shared spinner?
 * Every list page shows a spinner while data is loading. Using one component
 * ensures the spinner is accessible (role + aria-label), consistently sized
 * and consistently positioned across all features.
 *
 * @returns {React.JSX.Element} Animated spinner centered in a minimum-height container
 */

import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Props for LoadingSpinner. */
interface LoadingSpinnerProps {
  /** Additional Tailwind classes, e.g. `h-12 w-12` to override the default size. */
  className?: string
  /** Accessible label for screen readers. Defaults to 'Loading'. */
  label?: string
}

/**
 * Centered loading spinner with accessible label.
 *
 * @param props.className - Optional Tailwind overrides for the icon size or color
 * @param props.label - Screen reader label; defaults to 'Loading'
 * @returns {React.JSX.Element} Animated spinner
 */
export function LoadingSpinner({
  className,
  label = 'Loading',
}: LoadingSpinnerProps): React.JSX.Element {
  return (
    <div className="flex min-h-[30vh] items-center justify-center">
      {/*
        Loader2 is a circular arrow icon from lucide-react.
        animate-spin applies a continuous CSS rotation via Tailwind.
        role="status" + aria-label tell screen readers "this area is loading".
      */}
      <Loader2
        className={cn('h-8 w-8 animate-spin text-primary', className)}
        aria-label={label}
        role="status"
      />
    </div>
  )
}
