// frontend/src/pages/subAgent/SubAgentAccountList.tsx
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  Banknote,
  CheckCircle2,
  Landmark,
  Loader2,
  PlusCircle,
  QrCode,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import {
  subAgentAccountDetailsService,
  type BankAccount,
} from "@/services/subAgent/subAgentAccountDetailsService";

export default function SubAgentAccountList() {
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectingId, setSelectingId] = useState<string | null>(null);

  const loadAccounts = async () => {
    setLoading(true);
    const data = await subAgentAccountDetailsService.listBankDetails();
    setAccounts(data);
    setLoading(false);
  };

  useEffect(() => {
    loadAccounts();
  }, []);

  const handleSelect = async (accountId: string) => {
    setSelectingId(accountId);
    try {
      const result =
        await subAgentAccountDetailsService.selectBankDetails(accountId);
      if (!result.success) {
        toast.error(result.message ?? "Failed to select account.");
        return;
      }
      toast.success("Account selected for withdrawal.");
      // Update locally instead of refetching everything
      setAccounts((prev) =>
        prev.map((acc) => ({ ...acc, isSelected: acc.id === accountId })),
      );
    } finally {
      setSelectingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Account Details
          </h1>
          <p className="text-sm text-muted-foreground">
            All the bank/UPI accounts you've added. Select one to receive your
            commission withdrawal.
          </p>
        </div>
        <Button asChild className="bg-primary text-black hover:text-white">
          <Link to="/sub-agent/account-details">
            <PlusCircle className="mr-1 h-4 w-4" />
            Add Account Details
          </Link>
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading your accounts...
        </div>
      ) : accounts.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <Banknote className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              You haven't added any bank or UPI accounts yet.
            </p>
            <Button asChild className="bg-primary text-black hover:text-white">
              <Link to="/sub-agent/account-details">
                <PlusCircle className="mr-1 h-4 w-4" />
                Add Account Details
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {accounts.map((account) => {
            const isUpiOnly = !account.accountNumber && account.upiId;
            return (
              <Card
                key={account.id}
                className={
                  account.isSelected ? "border-primary ring-1 ring-primary" : ""
                }
              >
                <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    {isUpiOnly ? (
                      <QrCode className="h-4 w-4 text-primary" />
                    ) : (
                      <Landmark className="h-4 w-4 text-primary" />
                    )}
                    {isUpiOnly ? "UPI" : account.bankName || "Bank Account"}
                  </CardTitle>
                  {account.isSelected && (
                    <Badge variant="secondary" className="gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                      Selected for withdrawal
                    </Badge>
                  )}
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {account.accountHolderName && (
                    <p>
                      <span className="text-muted-foreground">Holder:</span>{" "}
                      {account.accountHolderName}
                    </p>
                  )}
                  {account.accountNumber && (
                    <p className="font-mono">
                      <span className="font-sans text-muted-foreground">
                        A/C:
                      </span>{" "}
                      {account.accountNumber}
                    </p>
                  )}
                  {account.ifscCode && (
                    <p className="font-mono">
                      <span className="font-sans text-muted-foreground">
                        IFSC:
                      </span>{" "}
                      {account.ifscCode}
                    </p>
                  )}
                  {account.branchName && (
                    <p>
                      <span className="text-muted-foreground">Branch:</span>{" "}
                      {account.branchName}
                    </p>
                  )}
                  {account.upiId && (
                    <p>
                      <span className="text-muted-foreground">UPI ID:</span>{" "}
                      {account.upiId}
                    </p>
                  )}

                  <div className="flex justify-end pt-2">
                    <Button
                      variant={account.isSelected ? "secondary" : "outline"}
                      size="sm"
                      disabled={
                        account.isSelected || selectingId === account.id
                      }
                      onClick={() => handleSelect(account.id)}
                    >
                      {selectingId === account.id ? (
                        <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                      ) : null}
                      {account.isSelected
                        ? "Selected"
                        : "Select for Withdrawal"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
