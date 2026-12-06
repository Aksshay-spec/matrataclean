// frontend/src/components/center/DonorDetailsDialog.tsx
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { DonorDetails } from "@/services/center/requestDocumentService";

interface DonorDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  donor: DonorDetails | null;
}

export function DonorDetailsDialog({ open, onOpenChange, donor }: DonorDetailsDialogProps) {
  const field = (label: string, value?: string | number | null) => (
    <div className="flex justify-between gap-4 border-b py-2 text-sm last:border-b-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">
        {value !== undefined && value !== null && value !== "" ? value : "—"}
      </span>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Donor Details</DialogTitle>
          <DialogDescription>Details on file for this donor.</DialogDescription>
        </DialogHeader>

        {donor ? (
          <div className="py-1">
            {field("Donor Code", donor.displayCode)}
            {field("Full Name", donor.fullName)}
            {field("Aadhaar Number", donor.aadhaarNumber)}
            {field(
              "Date of Birth",
              donor.dateOfBirth ? new Date(donor.dateOfBirth).toLocaleDateString() : undefined,
            )}
            {field("Marital Status", donor.maritalStatus)}
            {field("Religion", donor.religion)}
            {field("Qualification", donor.qualification)}
            {field("Occupation", donor.occupation)}
            {field("Mobile Number", donor.mobileNumber)}
            {field("Email", donor.email)}
            {field("Address", donor.address)}
            {field("City", donor.city)}
            {field("State", donor.state)}
          </div>
        ) : (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No donor details available.
          </p>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}