/**
 * EmptyState: rendered when a list has no items to display.
 *
 * WHY a dedicated empty state?
 * Every list page must have three explicit states: loading, error and empty.
 * Without a shared component, features typically render nothing (a blank area),
 * which looks like a loading or rendering bug. A visible empty state with a
 * friendly message and an optional action makes the UI self-explanatory.
 *
 * @returns {React.JSX.Element} Centered empty state UI
 */

import type { ReactNode } from 'react'

/** Props for EmptyState. */
interface EmptyStateProps {
  /** Primary message, e.g. 'No categories yet'. */
  title: string
  /** Optional secondary explanation shown below the title. */
  description?: string
  /**
   * Optional content rendered below the description.
   * Typically a "Create" button wrapped in HasRole for ADMIN users.
   */
  action?: ReactNode
}

/**
 * Centered empty state with title, optional description and optional action.
 *
 * @param props.title - Primary empty-state message
 * @param props.description - Optional secondary explanation
 * @param props.action - Optional call-to-action ReactNode
 * @returns {React.JSX.Element} Dashed-border empty state card
 */
export function EmptyState({ title, description, action }: EmptyStateProps): React.JSX.Element {
  return (
    <div className="flex min-h-[30vh] flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-8 text-center">
      <h3 className="text-lg font-semibold">{title}</h3>
      {description && (
        <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}
