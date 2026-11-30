/**
 * PageHeader: consistent page title and action area for all feature list pages.
 *
 * WHY a shared PageHeader?
 * Every list page has the same layout: a title on the left and an optional
 * "Create" button on the right. Using one component ensures consistent spacing,
 * typography and responsive behaviour across all features without repetition.
 *
 * @returns {React.JSX.Element} Page header with title, optional description and actions
 */

import type { ReactNode } from 'react'

/** Props for PageHeader. */
interface PageHeaderProps {
  /** Page title text, e.g. 'Categories'. */
  title: string
  /** Optional subtitle shown below the title in muted foreground. */
  description?: string
  /**
   * Optional content rendered on the right side of the header.
   * Typically a "Create" button wrapped in HasRole or HasPermission.
   */
  actions?: ReactNode
}

/**
 * Renders a page title, optional description, and an optional action slot.
 *
 * @param props.title - Heading text for the page
 * @param props.description - Optional subtitle in muted foreground
 * @param props.actions - Optional right-aligned React nodes (buttons, etc.)
 * @returns {React.JSX.Element} Page header row
 */
export function PageHeader({ title, description, actions }: PageHeaderProps): React.JSX.Element {
  return (
    <div className="mb-6 flex items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}
