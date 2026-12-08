// src/components/bank/DeleteBankDialog.tsx
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { Bank } from "@/types/bank";

interface DeleteBankDialogProps {
  /** The bank to delete. The dialog is open while this is set. */
  bank: Bank | null;
  deleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function DeleteBankDialog({
  bank,
  deleting,
  onClose,
  onConfirm,
}: DeleteBankDialogProps) {
  return (
    <AlertDialog
      open={!!bank}
      onOpenChange={(open) => {
        if (!open && !deleting) onClose();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this bank?</AlertDialogTitle>
          <AlertDialogDescription>
            {bank
              ? `"${bank.name}" (${bank.displayCode}) will be permanently removed. This cannot be undone.`
              : ""}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={deleting}
            onClick={(event) => {
              // Keep the dialog open until the delete request has finished.
              event.preventDefault();
              onConfirm();
            }}
          >
            {deleting ? "Deleting…" : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}