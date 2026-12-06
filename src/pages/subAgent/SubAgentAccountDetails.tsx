// frontend/src/pages/subAgent/SubAgentAccountDetails.tsx
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Landmark, Loader2, QrCode, Save } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

import {
  subAgentAccountDetailsService,
  type BankDetailsInput,
} from "@/services/subAgent/subAgentAccountDetailsService";

const EMPTY_FORM: BankDetailsInput = {
  accountHolderName: "",
  bankName: "",
  accountNumber: "",
  ifscCode: "",
  branchName: "",
  upiId: "",
};

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs text-red-600">{message}</p>;
}

export default function SubAgentAccountDetails() {
  const navigate = useNavigate();
  const [form, setForm] = useState<BankDetailsInput>(EMPTY_FORM);
  const [confirmAccountNumber, setConfirmAccountNumber] = useState("");
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleChange =
    (field: keyof BankDetailsInput) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setForm((prev) => ({ ...prev, [field]: e.target.value }));
    };

  const validateClientSide = (): boolean => {
    const next: Record<string, string> = {};

    if (form.accountNumber || confirmAccountNumber) {
      if (form.accountNumber !== confirmAccountNumber) {
        next.confirmAccountNumber = "Account numbers do not match";
      }
    }

    if (!((form.accountNumber && form.ifscCode) || form.upiId)) {
      next.upiId = "Provide either bank account + IFSC, or a UPI ID";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async () => {
    if (!validateClientSide()) {
      toast.error("Please fix the highlighted fields before saving.");
      return;
    }

    setSaving(true);
    try {
      const payload: BankDetailsInput = {
        accountHolderName: form.accountHolderName?.trim() || undefined,
        bankName: form.bankName?.trim() || undefined,
        accountNumber: form.accountNumber?.trim() || undefined,
        ifscCode: form.ifscCode?.trim().toUpperCase() || undefined,
        branchName: form.branchName?.trim() || undefined,
        upiId: form.upiId?.trim() || undefined,
      };

      const result = await subAgentAccountDetailsService.addBankDetails(payload);

      if (!result.success) {
        const fieldErrors: Record<string, string> = {};
        result.errors?.forEach((err) => {
          const key = err.path?.[0];
          if (typeof key === "string") fieldErrors[key] = err.message;
        });
        setErrors(fieldErrors);
        toast.error(result.message ?? "Failed to add account.");
        return;
      }

      toast.success("Account added successfully.");
      // Once added, an account can't be edited — send them to the list
      // page where they can see it and (optionally) select it for payout.
      navigate("/sub-agent/account-details/list");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Add Account Details
        </h1>
        <p className="text-sm text-muted-foreground">
          Add a bank or UPI account so your commission payouts can be sent to you.
          Once added, an account's details can't be edited — you can add another
          one instead and select whichever you'd like to use for withdrawal.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Landmark className="h-4 w-4 text-primary" />
            Bank Account Details
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label className="text-xs font-medium text-muted-foreground">
                Account Holder Name
              </Label>
              <Input
                className="mt-1"
                placeholder="As per bank records"
                value={form.accountHolderName}
                onChange={handleChange("accountHolderName")}
              />
              <FieldError message={errors.accountHolderName} />
            </div>

            <div>
              <Label className="text-xs font-medium text-muted-foreground">
                Bank Name
              </Label>
              <Input
                className="mt-1"
                placeholder="e.g. HDFC Bank"
                value={form.bankName}
                onChange={handleChange("bankName")}
              />
              <FieldError message={errors.bankName} />
            </div>

            <div>
              <Label className="text-xs font-medium text-muted-foreground">
                Account Number
              </Label>
              <Input
                className="mt-1 font-mono"
                placeholder="Enter account number"
                value={form.accountNumber}
                onChange={handleChange("accountNumber")}
              />
              <FieldError message={errors.accountNumber} />
            </div>

            <div>
              <Label className="text-xs font-medium text-muted-foreground">
                Confirm Account Number
              </Label>
              <Input
                className="mt-1 font-mono"
                placeholder="Re-enter account number"
                value={confirmAccountNumber}
                onChange={(e) => setConfirmAccountNumber(e.target.value)}
              />
              <FieldError message={errors.confirmAccountNumber} />
            </div>

            <div>
              <Label className="text-xs font-medium text-muted-foreground">
                IFSC Code
              </Label>
              <Input
                className="mt-1 font-mono uppercase"
                placeholder="e.g. HDFC0001234"
                value={form.ifscCode}
                onChange={handleChange("ifscCode")}
              />
              <FieldError message={errors.ifscCode} />
            </div>

            <div>
              <Label className="text-xs font-medium text-muted-foreground">
                Branch Name
              </Label>
              <Input
                className="mt-1"
                placeholder="e.g. MG Road Branch"
                value={form.branchName}
                onChange={handleChange("branchName")}
              />
              <FieldError message={errors.branchName} />
            </div>
          </div>

          <div className="border-t pt-5">
            <div className="mb-3 flex items-center gap-2">
              <QrCode className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">UPI Details</h3>
              <span className="text-xs text-muted-foreground">
                (optional if bank details are provided)
              </span>
            </div>
            <div className="sm:max-w-sm">
              <Label className="text-xs font-medium text-muted-foreground">
                UPI ID
              </Label>
              <Input
                className="mt-1"
                placeholder="e.g. yourname@upi"
                value={form.upiId}
                onChange={handleChange("upiId")}
              />
              <FieldError message={errors.upiId} />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              className="bg-primary text-black hover:text-white"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-1 h-4 w-4" />
              )}
              Add Account
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}