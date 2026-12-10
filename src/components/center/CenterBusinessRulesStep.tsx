// src/components/center/CenterBusinessRulesStep.tsx
//
// Step 2 of the center form: the optional pricing and credit rules.
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/FormField";
import {
  cleanDecimalInput,
  type CenterFormValues,
  type createCenterFormRules,
} from "@/lib/centerForm";

interface CenterBusinessRulesStepProps {
  form: UseFormReturn<CenterFormValues>;
  rules: ReturnType<typeof createCenterFormRules>;
}

export function CenterBusinessRulesStep({
  form,
  rules,
}: CenterBusinessRulesStepProps) {
  const {
    register,
    control,
    setValue,
    formState: { errors },
  } = form;
  // The "includes policy charge?" checkbox only appears once a price is entered.
  const agreedPrice = useWatch({ control, name: "costPerDonor" });

  return (
    <>
      <div className="sm:col-span-2">
        <h3 className="mb-1 border-b pb-1 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Business Rules
        </h3>
        <p className="mb-2 mt-2 text-sm text-muted-foreground">
          All fields in this section are optional.
        </p>
      </div>

      <FormField
        label="Credit (Number of Donor)"
        error={errors.creditLimit?.message}
      >
        <Input
          inputMode="decimal"
          placeholder="Credit limit for number of donors"
          {...register("creditLimit", { validate: rules.creditLimit })}
          onChange={(e) =>
            setValue("creditLimit", cleanDecimalInput(e.target.value))
          }
        />
      </FormField>

      <FormField label="TCS %" error={errors.tcs?.message}>
        <Input
          inputMode="decimal"
          placeholder="e.g. 1"
          {...register("tcs", { validate: rules.tcs })}
          onChange={(e) => setValue("tcs", cleanDecimalInput(e.target.value))}
        />
      </FormField>

      <div className="space-y-2">
        <FormField label="Agreed Price (₹)" error={errors.costPerDonor?.message}>
          <Input
            inputMode="decimal"
            placeholder="e.g. 500"
            {...register("costPerDonor", { validate: rules.costPerDonor })}
            onChange={(e) => {
              const cleaned = cleanDecimalInput(e.target.value);
              setValue("costPerDonor", cleaned);
              // Clearing the price also clears the checkbox, so a stale "yes"
              // can't linger with no price set.
              if (!cleaned) setValue("agreedPriceIncludesPolicy", false);
            }}
          />
        </FormField>

        {!!agreedPrice && (
          <Controller
            control={control}
            name="agreedPriceIncludesPolicy"
            render={({ field }) => (
              <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                <Checkbox
                  checked={field.value}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                />
                Does this agreed price include the policy charge amount?
              </label>
            )}
          />
        )}
      </div>

      <FormField
        label="Cost Per Donor (₹)"
        error={errors.costPerDonorDocument?.message}
      >
        <Input
          inputMode="decimal"
          placeholder="e.g. 100"
          {...register("costPerDonorDocument", {
            validate: rules.costPerDonorDocument,
          })}
          onChange={(e) =>
            setValue("costPerDonorDocument", cleanDecimalInput(e.target.value))
          }
        />
      </FormField>
    </>
  );
}