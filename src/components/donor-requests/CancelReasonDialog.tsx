//frontend/src/components/donor-requests/CancelReasonDialog.tsx
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface CancelReasonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (remarks: string) => void | Promise<void>;
  submitting?: boolean;
  requestCode?: string;
}

export function CancelReasonDialog({
  open,
  onOpenChange,
  onConfirm,
  submitting,
  requestCode,
}: CancelReasonDialogProps) {
  const [remarks, setRemarks] = useState("");
  const reset = () => setRemarks("");

  const handleConfirm = async () => {
    if (!remarks.trim()) return;
    await onConfirm(remarks.trim());
    reset();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            Cancel Request{requestCode ? ` — ${requestCode}` : ""}
          </DialogTitle>
          <DialogDescription>
            Please provide a reason for cancelling this request. It will be
            saved with the request's history.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5 py-2">
          <Label htmlFor="cancelRemarks">
            Reason <span className="text-destructive">*</span>
          </Label>
          <Textarea
            id="cancelRemarks"
            placeholder="Why is this request being cancelled?"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            rows={4}
          />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Back
          </Button>
          <Button
            variant="destructive"
            onClick={handleConfirm}
            disabled={!remarks.trim() || submitting}
          >
            {submitting ? "Cancelling..." : "Confirm Cancellation"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}