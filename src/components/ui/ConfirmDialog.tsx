/**
 * ConfirmDialog: reusable confirmation modal for destructive actions.
 *
 * WHY a shared ConfirmDialog instead of inline per feature?
 * Every destructive action (delete category, delete user, lock account) needs
 * the same pattern: a dialog with a title, description, Cancel and Confirm buttons.
 * A shared component avoids repeating Dialog boilerplate and ensures consistent
 * behaviour and styling across all features.
 *
 * The dialog is controlled externally (open/onClose) so the parent can coordinate
 * its state with the mutation lifecycle and prevent double-submission.
 *
 * @returns {React.JSX.Element} Confirmation dialog
 */

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

/** Props for ConfirmDialog. */
interface ConfirmDialogProps {
  /** Whether the dialog is currently open. */
  open: boolean
  /** Called when the dialog should close (Cancel button or Escape key). */
  onClose: () => void
  /** Called when the user confirms the action. */
  onConfirm: () => void
  /** Dialog heading, e.g. 'Delete category'. */
  title: string
  /** Explanatory text shown below the title. */
  description: string
  /** Label for the confirm button. Defaults to 'Confirm'. */
  confirmLabel?: string
  /**
   * When true, the confirm button is styled as a destructive (red) action.
   * Defaults to true because most confirmations protect a destructive operation.
   */
  destructive?: boolean
  /**
   * When true, the confirm button shows a loading state and buttons are disabled.
   * Set this to `mutation.isPending` to prevent double-submission.
   */
  isPending?: boolean
  /** Optional inline mutation error kept visible while the dialog remains open. */
  error?: string
}

/**
 * A reusable confirmation dialog for destructive or irreversible actions.
 *
 * @param props.open - Whether the dialog is visible
 * @param props.onClose - Called on Cancel, Escape, or overlay click
 * @param props.onConfirm - Called when the user clicks the confirm button
 * @param props.title - Dialog heading text
 * @param props.description - Explanatory body text
 * @param props.confirmLabel - Confirm button label; defaults to 'Confirm'
 * @param props.destructive - True makes the confirm button red; defaults to true
 * @param props.isPending - Disables both buttons while mutation is in-flight
 * @returns {React.JSX.Element} Confirmation dialog
 */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = true,
  isPending = false,
  error,
}: ConfirmDialogProps): React.JSX.Element {
  return (
    // onOpenChange fires on Escape key and overlay click; treat both as Cancel.
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {error && (
          <div
            role="alert"
            className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {error}
          </div>
        )}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={onClose}
            // Disable during pending mutation to prevent cancel while action is in-flight.
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            onClick={onConfirm}
            // Disable + show feedback so the user cannot double-submit.
            disabled={isPending}
          >
            {isPending ? 'Please wait...' : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
