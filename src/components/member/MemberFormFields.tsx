// src/components/member/MemberFormFields.tsx
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormField } from "@/components/FormField";
import { StateCityFields } from "@/components/StateCityFields";
import { PasswordInput } from "@/components/auth/PasswordInput";
import {
  MEMBER_ROLE_OPTIONS,
  PASSWORD_RULE_MESSAGE,
  memberFormRules,
  type MemberFormValues,
} from "@/lib/memberForm";

interface MemberFormFieldsProps {
  form: UseFormReturn<MemberFormValues>;
  /**
   * "admin": the admin picks the role (Agent / Sub-Agent).
   * "agent": an Agent adding a Sub-Agent — no role field.
   */
  variant: "admin" | "agent";
  /** Lower-case name used in the helper texts: "member" or "sub-agent". */
  entity: string;
}

/** All the input fields of the Add Member / Add Sub-Agent form. */
export function MemberFormFields({ form, variant, entity }: MemberFormFieldsProps) {
  const {
    register,
    control,
    setValue,
    clearErrors,
    getValues,
    formState: { errors },
  } = form;

  const selectedRole = useWatch({ control, name: "role" });
  const selectedState = useWatch({ control, name: "state" });

  // The commission only applies to Sub-Agents.
  const showCommission = variant === "agent" || selectedRole === "SUB_AGENT";

  return (
    <>
      {variant === "admin" && (
        <div className="sm:col-span-2">
          <FormField label="Role" error={errors.role?.message} required>
            <Controller
              name="role"
              control={control}
              rules={{ validate: memberFormRules.role }}
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(value) => {
                    field.onChange(value);
                    clearErrors("role");
                  }}
                  onOpenChange={(open) => {
                    if (!open) field.onBlur();
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    {MEMBER_ROLE_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>
        </div>
      )}

      <div className="sm:col-span-2">
        <FormField label="Full Name" error={errors.name?.message} required>
          <Input
            placeholder={`${entity === "member" ? "Member" : "Sub-Agent"}'s full name`}
            {...register("name", { validate: memberFormRules.name })}
          />
        </FormField>
      </div>

      <FormField label="Email" error={errors.email?.message}>
        <Input
          type="email"
          placeholder="email@example.com"
          {...register("email", {
            validate: memberFormRules.email,
            onChange: () => clearErrors("email"),
          })}
        />
      </FormField>

      <FormField label="Mobile Number" error={errors.phoneNumber?.message}>
        <Input
          inputMode="numeric"
          maxLength={10}
          placeholder="10-digit mobile number"
          {...register("phoneNumber", { validate: memberFormRules.phoneNumber })}
        />
      </FormField>

      <p className="-mt-2 text-xs text-muted-foreground sm:col-span-2">
        At least one of email or mobile number is required.
      </p>

      <div className="sm:col-span-2">
        <FormField label="Address" error={errors.address?.message} required>
          <Input
            placeholder="House / street / area"
            {...register("address", { validate: memberFormRules.address })}
          />
        </FormField>
      </div>

      <StateCityFields
        control={control}
        errors={errors}
        selectedState={selectedState}
        setValue={setValue}
        clearErrors={clearErrors}
      />

      <FormField label="Password" error={errors.password?.message} required>
        <PasswordInput
          placeholder="At least 6 characters"
          {...register("password", { validate: memberFormRules.password })}
        />
      </FormField>

      <FormField
        label="Confirm Password"
        error={errors.confirmPassword?.message}
        required
      >
        <PasswordInput
          placeholder="Re-enter password"
          {...register("confirmPassword", {
            validate: (value) =>
              memberFormRules.confirmPassword(value, getValues("password")),
          })}
        />
      </FormField>

      <p className="-mt-2 text-xs text-muted-foreground sm:col-span-2">
        {PASSWORD_RULE_MESSAGE}. The {entity} will be required to set a new
        password on first login.
      </p>

      {showCommission && (
        <div className="sm:col-span-2">
          <FormField
            label="Document Charge (₹)"
            error={errors.commissionPerDonor?.message}
          >
            <Input
              type="number"
              min={0}
              step="0.01"
              placeholder="e.g. 500 (optional)"
              {...register("commissionPerDonor", {
                validate: memberFormRules.commissionPerDonor,
              })}
            />
          </FormField>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Optional. Amount this {entity} earns for every donor they bring in.
          </p>
        </div>
      )}
    </>
  );
}