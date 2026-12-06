// src/pages/BankForm.tsx
// Add / Edit a Sub-Admin (Bank). Same fields as the in-house member form,
// minus role, password and commission — banks have no login or dashboard.
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useForm, Controller, type SubmitHandler } from "react-hook-form";
import { ArrowLeft, ImageOff, Loader2, Save, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { bankService } from "@/services/bankService";
import { toast } from "sonner";
import { INDIA_STATES, getCitiesForState } from "@/data/indiaStatesCities";

type FormValues = {
  name: string;
  email: string;
  phoneNumber: string;
  address: string;
  state: string;
  city: string;
};

// Signature / stamp images
const IMAGE_TYPES = ["image/jpeg", "image/png"];
const IMAGE_MAX_MB = 10;

// Local preview URL for a picked file; revoked when the file changes.
function useObjectUrl(file: File | null): string | null {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);
  return url;
}

function ImagePreviewBox({
  title,
  src,
  note,
}: {
  title: string;
  src: string | null;
  note?: string;
}) {
  return (
    <div className="space-y-2">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <div className="flex h-40 items-center justify-center overflow-hidden rounded-lg border bg-muted/30">
        {src ? (
          <img
            src={src}
            alt={title}
            className="max-h-full max-w-full object-contain"
          />
        ) : (
          <div className="flex flex-col items-center gap-1 text-xs text-muted-foreground">
            <ImageOff className="h-5 w-5" />
            Not uploaded
          </div>
        )}
      </div>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

const defaultValues: FormValues = {
  name: "",
  email: "",
  phoneNumber: "",
  address: "",
  state: "",
  city: "",
};

function Field({
  label,
  error,
  required,
  children,
}: {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

export default function BankForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);

  const [saving, setSaving] = useState(false);
  const [loadingBank, setLoadingBank] = useState(isEdit);

  // Signature & stamp: newly picked files + the ones already saved (edit mode)
  const [signatureFile, setSignatureFile] = useState<File | null>(null);
  const [stampFile, setStampFile] = useState<File | null>(null);
  const [savedSignatureUrl, setSavedSignatureUrl] = useState<string | null>(
    null,
  );
  const [savedStampUrl, setSavedStampUrl] = useState<string | null>(null);
  const signaturePreview = useObjectUrl(signatureFile);
  const stampPreview = useObjectUrl(stampFile);

  const pickImage = (
    e: React.ChangeEvent<HTMLInputElement>,
    setFile: (f: File | null) => void,
  ) => {
    const file = e.target.files?.[0] ?? null;
    e.target.value = ""; // allow picking the same file again
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      toast.error("Please upload a JPG or PNG image.");
      return;
    }
    if (file.size > IMAGE_MAX_MB * 1024 * 1024) {
      toast.error(`Image must be ${IMAGE_MAX_MB} MB or smaller.`);
      return;
    }
    setFile(file);
  };

  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    watch,
    control,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ mode: "onBlur", defaultValues });

  const selectedState = watch("state");
  const cityOptions = getCitiesForState(selectedState);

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
        reset({
          name: bank.name,
          email: bank.email ?? "",
          phoneNumber: bank.phoneNumber ?? "",
          address: bank.address ?? "",
          state: bank.state ?? "",
          city: bank.city ?? "",
        });
        setSavedSignatureUrl(bank.signatureUrl);
        setSavedStampUrl(bank.stampUrl);
      } catch (err) {
        toast.error((err as Error).message || "Failed to load bank");
        navigate("/banks");
      } finally {
        if (!cancelled) setLoadingBank(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id, navigate, reset]);

  const onSubmit: SubmitHandler<FormValues> = async (data) => {
    if (!data.email.trim() && !data.phoneNumber.trim()) {
      setError("email", {
        type: "manual",
        message: "Provide an email or phone number",
      });
      return;
    }

    setSaving(true);
    try {
      const exists = await bankService.checkContactExists({
        email: data.email.trim() || undefined,
        phoneNumber: data.phoneNumber.trim() || undefined,
        excludeId: id,
      });
      if (exists) {
        setError("email", {
          type: "manual",
          message: "An account with this email or phone already exists",
        });
        setSaving(false);
        return;
      }

      const payload = {
        name: data.name.trim(),
        email: data.email.trim() || undefined,
        phoneNumber: data.phoneNumber.trim() || undefined,
        address: data.address.trim(),
        state: data.state,
        city: data.city,
      };

      const files = { signature: signatureFile, stamp: stampFile };

      if (isEdit && id) {
        await bankService.update(id, payload, files);
        toast.success("Bank updated successfully");
      } else {
        await bankService.create(payload, files);
        toast.success("Bank added successfully");
      }
      navigate("/banks");
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message ||
          (err as Error).message ||
          "Failed to save bank",
      );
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
                <Field label="Bank Name" error={errors.name?.message} required>
                  <Input
                    placeholder="Bank / sub-admin full name"
                    {...register("name", {
                      validate: (v) =>
                        v.trim().length >= 2
                          ? true
                          : "Name must be at least 2 characters",
                    })}
                  />
                </Field>
              </div>

              <Field label="Email" error={errors.email?.message}>
                <Input
                  type="email"
                  placeholder="email@example.com"
                  {...register("email", {
                    validate: (v) =>
                      !v ||
                      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ||
                      "Enter a valid email address",
                    onChange: () => clearErrors("email"),
                  })}
                />
              </Field>

              <Field label="Mobile Number" error={errors.phoneNumber?.message}>
                <Input
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  {...register("phoneNumber", {
                    validate: (v) =>
                      !v ||
                      /^\d{10}$/.test(v) ||
                      "Enter a valid 10-digit mobile number",
                  })}
                />
              </Field>

              <p className="-mt-2 text-xs text-muted-foreground sm:col-span-2">
                At least one of email or mobile number is required.
              </p>

              <div className="sm:col-span-2">
                <Field label="Address" error={errors.address?.message} required>
                  <Input
                    placeholder="House / street / area"
                    {...register("address", {
                      validate: (v) =>
                        v.trim().length >= 5
                          ? true
                          : "Address must be at least 5 characters",
                    })}
                  />
                </Field>
              </div>

              <Field label="State" error={errors.state?.message} required>
                <Controller
                  name="state"
                  control={control}
                  rules={{ validate: (v) => (!!v ? true : "State is required") }}
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        field.onChange(value);
                        setValue("city", "", { shouldValidate: false });
                        clearErrors("state");
                      }}
                      onOpenChange={(open) => {
                        if (!open) field.onBlur();
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select state" />
                      </SelectTrigger>
                      <SelectContent>
                        {INDIA_STATES.map((state) => (
                          <SelectItem key={state} value={state}>
                            {state}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field label="City" error={errors.city?.message} required>
                <Controller
                  name="city"
                  control={control}
                  rules={{ validate: (v) => (!!v ? true : "City is required") }}
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        field.onChange(value);
                        clearErrors("city");
                      }}
                      onOpenChange={(open) => {
                        if (!open) field.onBlur();
                      }}
                      disabled={!selectedState}
                    >
                      <SelectTrigger>
                        <SelectValue
                          placeholder={
                            selectedState ? "Select city" : "Select state first"
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {cityOptions.map((city) => (
                          <SelectItem key={city} value={city}>
                            {city}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field label="Signature">
                <Input
                  type="file"
                  accept={IMAGE_TYPES.join(",")}
                  onChange={(e) => pickImage(e, setSignatureFile)}
                />
                {signatureFile && (
                  <button
                    type="button"
                    className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => setSignatureFile(null)}
                  >
                    <X className="h-3 w-3" /> Remove selected ({signatureFile.name})
                  </button>
                )}
              </Field>

              <Field label="Stamp">
                <Input
                  type="file"
                  accept={IMAGE_TYPES.join(",")}
                  onChange={(e) => pickImage(e, setStampFile)}
                />
                {stampFile && (
                  <button
                    type="button"
                    className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => setStampFile(null)}
                  >
                    <X className="h-3 w-3" /> Remove selected ({stampFile.name})
                  </button>
                )}
              </Field>

              <p className="-mt-2 text-xs text-muted-foreground sm:col-span-2">
                Optional. JPG or PNG, up to {IMAGE_MAX_MB} MB each.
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

      {/* Signature & stamp — shown at the bottom of the page. Previews the
          file just picked, or the one already saved for this bank. */}
      {!loadingBank && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Signature &amp; Stamp</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-2">
            <ImagePreviewBox
              title="Signature"
              src={signaturePreview ?? savedSignatureUrl}
              note={
                signaturePreview
                  ? "New image selected — it is saved when you click the save button."
                  : undefined
              }
            />
            <ImagePreviewBox
              title="Stamp"
              src={stampPreview ?? savedStampUrl}
              note={
                stampPreview
                  ? "New image selected — it is saved when you click the save button."
                  : undefined
              }
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}