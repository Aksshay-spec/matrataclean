// src/pages/BankForm.tsx
// Add / Edit a Sub-Admin (Bank). Same fields as the in-house member form,
// minus role, password and commission — banks have no login or dashboard.
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useForm, useWatch, type SubmitHandler } from "react-hook-form";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { BankFormField } from "@/components/bank/BankFormField";
import { BankImageField } from "@/components/bank/BankImageField";
import { BankImagePreviewCard } from "@/components/bank/BankImagePreviewCard";
import { BankStateCityFields } from "@/components/bank/BankStateCityFields";
import { bankService } from "@/services/bankService";
import { getApiErrorMessage } from "@/lib/apiError";
import { BANK_IMAGE_MAX_MB } from "@/lib/bankImage";
import {
  CONTACT_EXISTS_MESSAGE,
  CONTACT_REQUIRED_MESSAGE,
  DEFAULT_BANK_FORM_VALUES,
  bankFormRules,
  bankToFormValues,
  hasContact,
  toBankInput,
  type BankFormValues,
} from "@/lib/bankForm";

export default function BankForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);

  const [saving, setSaving] = useState(false);
  const [loadingBank, setLoadingBank] = useState(isEdit);

  // Signature & stamp: newly picked files + the ones already saved (edit mode).
  const [signatureFile, setSignatureFile] = useState<File | null>(null);
  const [stampFile, setStampFile] = useState<File | null>(null);
  const [savedSignatureUrl, setSavedSignatureUrl] = useState<string | null>(
    null,
  );
  const [savedStampUrl, setSavedStampUrl] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    control,
    setValue,
    reset,
    formState: { errors },
  } = useForm<BankFormValues>({
    mode: "onBlur",
    defaultValues: DEFAULT_BANK_FORM_VALUES,
  });

  const selectedState = useWatch({ control, name: "state" });

  // Edit mode — load the existing bank into the form.
  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    (async () => {
      try {
        const bank = await bankService.getById(id);
        if (cancelled) return;
        if (!bank) {
          toast.error("Bank not found");
          navigate("/banks");
          return;
        }
        reset(bankToFormValues(bank));
        setSavedSignatureUrl(bank.signatureUrl);
        setSavedStampUrl(bank.stampUrl);
      } catch (error) {
        if (cancelled) return;
        toast.error(getApiErrorMessage(error, "Failed to load bank"));
        navigate("/banks");
      } finally {
        if (!cancelled) setLoadingBank(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id, navigate, reset]);

  const onSubmit: SubmitHandler<BankFormValues> = async (values) => {
    if (!hasContact(values)) {
      setError("email", { type: "manual", message: CONTACT_REQUIRED_MESSAGE });
      return;
    }

    const payload = toBankInput(values);

    setSaving(true);
    try {
      const exists = await bankService.checkContactExists({
        email: payload.email,
        phoneNumber: payload.phoneNumber,
        excludeId: id,
      });
      if (exists) {
        setError("email", { type: "manual", message: CONTACT_EXISTS_MESSAGE });
        return;
      }

      const files = { signature: signatureFile, stamp: stampFile };

      if (id) {
        await bankService.update(id, payload, files);
        toast.success("Bank updated successfully");
      } else {
        await bankService.create(payload, files);
        toast.success("Bank added successfully");
      }
      navigate("/banks");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to save bank"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to="/banks">
            <ArrowLeft className="mr-1 h-4 w-4" /> Back to Banks
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{isEdit ? "Edit Bank" : "Add New Bank (Sub-Admin)"}</CardTitle>
        </CardHeader>

        <CardContent>
          {loadingBank ? (
            <div className="flex items-center justify-center py-10 text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading…
            </div>
          ) : (
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="grid gap-5 sm:grid-cols-2"
              noValidate
            >
              <div className="sm:col-span-2">
                <BankFormField
                  label="Bank Name"
                  error={errors.name?.message}
                  required
                >
                  <Input
                    placeholder="Bank / sub-admin full name"
                    {...register("name", { validate: bankFormRules.name })}
                  />
                </BankFormField>
              </div>

              <BankFormField label="Email" error={errors.email?.message}>
                <Input
                  type="email"
                  placeholder="email@example.com"
                  {...register("email", {
                    validate: bankFormRules.email,
                    onChange: () => clearErrors("email"),
                  })}
                />
              </BankFormField>

              <BankFormField
                label="Mobile Number"
                error={errors.phoneNumber?.message}
              >
                <Input
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  {...register("phoneNumber", {
                    validate: bankFormRules.phoneNumber,
                  })}
                />
              </BankFormField>

              <p className="-mt-2 text-xs text-muted-foreground sm:col-span-2">
                At least one of email or mobile number is required.
              </p>

              <div className="sm:col-span-2">
                <BankFormField
                  label="Address"
                  error={errors.address?.message}
                  required
                >
                  <Input
                    placeholder="House / street / area"
                    {...register("address", {
                      validate: bankFormRules.address,
                    })}
                  />
                </BankFormField>
              </div>

              <BankStateCityFields
                control={control}
                errors={errors}
                selectedState={selectedState}
                setValue={setValue}
                clearErrors={clearErrors}
              />

              <BankImageField
                label="Signature"
                file={signatureFile}
                onChange={setSignatureFile}
              />
              <BankImageField
                label="Stamp"
                file={stampFile}
                onChange={setStampFile}
              />

              <p className="-mt-2 text-xs text-muted-foreground sm:col-span-2">
                Optional. JPG or PNG, up to {BANK_IMAGE_MAX_MB} MB each.
              </p>

              <p className="text-xs text-muted-foreground sm:col-span-2">
                Banks are records only — they do not get a login or dashboard,
                so no password is needed.
              </p>

              <div className="flex justify-end sm:col-span-2">
                <Button
                  className="bg-primary text-black hover:text-white"
                  type="submit"
                  disabled={saving}
                >
                  {saving ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      {isEdit ? "Update Bank" : "Save Bank"}
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Signature & stamp preview — shown at the bottom of the page. */}
      {!loadingBank && (
        <BankImagePreviewCard
          signatureFile={signatureFile}
          stampFile={stampFile}
          savedSignatureUrl={savedSignatureUrl}
          savedStampUrl={savedStampUrl}
        />
      )}
    </div>
  );
}