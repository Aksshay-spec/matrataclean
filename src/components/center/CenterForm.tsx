// src/components/center/CenterForm.tsx
//
// The two-step "Add Center" / "Edit Center" form. Both screens use it:
//   mode="create"            -> empty form, password required
//   mode="edit" + `center`   -> pre-filled, blank password keeps the current one
// The pages themselves (CenterCreate.tsx and CenterEdit.tsx) just pick the mode.
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm, type SubmitHandler } from "react-hook-form";
import { ArrowLeft, ArrowRight, Loader2, Save } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CenterBusinessRulesStep } from "@/components/center/CenterBusinessRulesStep";
import { CenterDetailsStep } from "@/components/center/CenterDetailsStep";
import { CenterStepIndicator } from "@/components/center/CenterStepIndicator";
import { getApiErrorMessage } from "@/lib/apiError";
import {
  DEFAULT_CENTER_FORM_VALUES,
  STEP1_VALIDATED_FIELDS,
  centerToFormValues,
  createCenterFormRules,
  toCreateCenterInput,
  toUpdateCenterInput,
  type CenterFormValues,
} from "@/lib/centerForm";
import { centerService } from "@/services/centerService";
import type { Center } from "@/types/center";

type CenterFormProps =
  | { mode: "create"; center?: undefined }
  | { mode: "edit"; center: Center };

export function CenterForm({ mode, center }: CenterFormProps) {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);

  const initialValues = useMemo(
    () => (center ? centerToFormValues(center) : DEFAULT_CENTER_FORM_VALUES),
    [center],
  );
  const rules = useMemo(
    () => createCenterFormRules(mode, initialValues),
    [mode, initialValues],
  );

  // mode "onBlur": errors appear as soon as a field loses focus, instead of
  // only when Next / Save is clicked.
  const form = useForm<CenterFormValues>({
    mode: "onBlur",
    reValidateMode: "onBlur",
    defaultValues: initialValues,
  });

  const goToStep = (next: number) => {
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleNext = async () => {
    const valid = await form.trigger(STEP1_VALIDATED_FIELDS);
    if (valid) goToStep(2);
  };

  const onSubmit: SubmitHandler<CenterFormValues> = async (values) => {
    setSaving(true);
    try {
      if (mode === "edit") {
        await centerService.update(center.id, toUpdateCenterInput(values));
        toast.success("Center updated successfully");
      } else {
        await centerService.create(toCreateCenterInput(values));
        toast.success("Center added successfully");
      }
      navigate("/centers");
    } catch (error) {
      toast.error(
        getApiErrorMessage(
          error,
          mode === "edit" ? "Failed to update center" : "Failed to save center",
        ),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to="/centers">
            <ArrowLeft className="mr-1 h-4 w-4" /> Back to Centers
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{mode === "edit" ? "Edit Center" : "Add New Center"}</CardTitle>
          <CenterStepIndicator current={step} />
        </CardHeader>

        <CardContent>
          {step === 1 && (
            <>
              <CenterDetailsStep form={form} mode={mode} rules={rules} />
              <div className="mt-5 flex justify-end">
                <Button
                  className="bg-primary text-black hover:text-white"
                  type="button"
                  onClick={handleNext}
                >
                  Next <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </>
          )}

          {step === 2 && (
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="grid gap-5 sm:grid-cols-2"
              noValidate
            >
              <CenterBusinessRulesStep form={form} rules={rules} />

              <div className="flex flex-wrap justify-between gap-2 sm:col-span-2">
                <Button
                  className="bg-primary text-black hover:bg-black hover:text-white"
                  type="button"
                  variant="outline"
                  onClick={() => goToStep(1)}
                  disabled={saving}
                >
                  <ArrowLeft className="mr-2 h-4 w-4" /> Back
                </Button>
                <Button
                  className="bg-primary text-black hover:text-white"
                  type="submit"
                  disabled={saving}
                >
                  {saving ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving…
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      {mode === "edit" ? "Update Center" : "Save Center"}
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}