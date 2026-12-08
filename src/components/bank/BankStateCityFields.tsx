// src/components/bank/BankStateCityFields.tsx
import {
  Controller,
  type Control,
  type FieldErrors,
  type UseFormClearErrors,
  type UseFormSetValue,
} from "react-hook-form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BankFormField } from "@/components/bank/BankFormField";
import { bankFormRules, type BankFormValues } from "@/lib/bankForm";
import { INDIA_STATES, getCitiesForState } from "@/data/indiaStatesCities";

interface BankStateCityFieldsProps {
  control: Control<BankFormValues>;
  errors: FieldErrors<BankFormValues>;
  /** The currently chosen state ("" when none). */
  selectedState: string;
  setValue: UseFormSetValue<BankFormValues>;
  clearErrors: UseFormClearErrors<BankFormValues>;
}

/** State and City dropdowns. The city list depends on the chosen state. */
export function BankStateCityFields({
  control,
  errors,
  selectedState,
  setValue,
  clearErrors,
}: BankStateCityFieldsProps) {
  const cityOptions = getCitiesForState(selectedState);

  return (
    <>
      <BankFormField label="State" error={errors.state?.message} required>
        <Controller
          name="state"
          control={control}
          rules={{ validate: bankFormRules.state }}
          render={({ field }) => (
            <Select
              value={field.value}
              onValueChange={(value) => {
                field.onChange(value);
                // A city belongs to one state, so changing the state clears it.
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
      </BankFormField>

      <BankFormField label="City" error={errors.city?.message} required>
        <Controller
          name="city"
          control={control}
          rules={{ validate: bankFormRules.city }}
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
      </BankFormField>
    </>
  );
}