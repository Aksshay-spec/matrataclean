// src/components/center/CenterDetailsStep.tsx
//
// Step 1 of the center form: name, password, people, contact and address.
import type { UseFormReturn } from "react-hook-form";
import { useWatch } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/FormField";
import { StateCityFields } from "@/components/StateCityFields";
import { PasswordInput } from "@/components/auth/PasswordInput";
import {
  PASSWORD_RULE_MESSAGE,
  cleanMobileInput,
  type CenterFormMode,
  type CenterFormValues,
  type createCenterFormRules,
} from "@/lib/centerForm";

interface CenterDetailsStepProps {
  form: UseFormReturn<CenterFormValues>;
  mode: CenterFormMode;
  rules: ReturnType<typeof createCenterFormRules>;
}

function SectionHeading({ title, first }: { title: string; first?: boolean }) {
  return (
    <div className="sm:col-span-2">
      <h3
        className={`mb-4 border-b pb-1 text-xs font-semibold uppercase tracking-widest text-muted-foreground ${
          first ? "" : "mt-2"
        }`}
      >
        {title}
      </h3>
    </div>
  );
}

export function CenterDetailsStep({ form, mode, rules }: CenterDetailsStepProps) {
  const {
    register,
    control,
    setValue,
    clearErrors,
    formState: { errors },
  } = form;
  const selectedState = useWatch({ control, name: "state" });

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <SectionHeading title="Center Details" first />

      <FormField label="Center Name" error={errors.centerName?.message} required>
        <Input
          placeholder="Full name of the center"
          {...register("centerName", { validate: rules.centerName })}
        />
      </FormField>

      <FormField
        label="Password"
        error={errors.password?.message}
        required={mode === "create"}
      >
        <PasswordInput
          placeholder={
            mode === "create"
              ? "Enter center password"
              : "Leave blank to keep current password"
          }
          {...register("password", { validate: rules.password })}
        />
        <p className="text-xs text-muted-foreground">{PASSWORD_RULE_MESSAGE}.</p>
      </FormField>

      <FormField label="Doctor Name" error={errors.doctorName?.message}>
        <Input
          placeholder="Primary doctor's name"
          {...register("doctorName", { validate: rules.doctorName })}
        />
      </FormField>

      <FormField label="Counsellor Name" error={errors.counsellorName?.message}>
        <Input
          placeholder="Counsellor's name"
          {...register("counsellorName", { validate: rules.counsellorName })}
        />
      </FormField>

      <FormField label="Contact Person" error={errors.contactPerson?.message}>
        <Input
          placeholder="Primary point of contact"
          {...register("contactPerson", { validate: rules.contactPerson })}
        />
      </FormField>

      <SectionHeading title="Contact Information" />

      <FormField label="Mobile Number" error={errors.mobileNumber?.message}>
        <Input
          inputMode="numeric"
          maxLength={10}
          placeholder="10-digit mobile number"
          {...register("mobileNumber", { validate: rules.mobileNumber })}
          onChange={(e) =>
            setValue("mobileNumber", cleanMobileInput(e.target.value), {
              shouldDirty: true,
            })
          }
        />
      </FormField>

      <FormField label="Email" error={errors.email?.message}>
        <Input
          type="email"
          placeholder="email@example.com"
          {...register("email", { validate: rules.email })}
        />
      </FormField>

      <SectionHeading title="Address" />

      <StateCityFields
        control={control}
        errors={errors}
        selectedState={selectedState}
        setValue={setValue}
        clearErrors={clearErrors}
        required={false}
      />

      <div className="sm:col-span-2">
        <FormField label="Full Address">
          <Textarea
            rows={3}
            placeholder="Building / floor, street, area, pincode"
            {...register("address")}
          />
        </FormField>
      </div>
    </div>
  );
}