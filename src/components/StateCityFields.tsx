// src/components/StateCityFields.tsx
import {
  Controller,
  type Control,
  type FieldErrors,
  type FieldValues,
  type Path,
  type PathValue,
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
import { FormField } from "@/components/FormField";
import { INDIA_STATES, getCitiesForState } from "@/data/indiaStatesCities";

/** Any react-hook-form form that has a `state` and a `city` field. */
type StateCityForm = FieldValues & { state: string; city: string };

interface StateCityFieldsProps<T extends StateCityForm> {
  control: Control<T>;
  errors: FieldErrors<T>;
  /** The currently chosen state ("" when none). */
  selectedState: string;
  setValue: UseFormSetValue<T>;
  clearErrors: UseFormClearErrors<T>;
  /** Whether a state and a city must be chosen. Defaults to true. */
  required?: boolean;
}

/** State and City dropdowns. The city list depends on the chosen state. */
export function StateCityFields<T extends StateCityForm>({
  control,
  errors,
  selectedState,
  setValue,
  clearErrors,
  required = true,
}: StateCityFieldsProps<T>) {
  const stateField = "state" as Path<T>;
  const cityField = "city" as Path<T>;
  const cityOptions = getCitiesForState(selectedState);
  const fieldErrors = errors as FieldErrors<StateCityForm>;

  return (
    <>
      <FormField
        label="State"
        error={fieldErrors.state?.message as string | undefined}
        required={required}
      >
        <Controller
          name={stateField}
          control={control}
          rules={
            required
              ? { validate: (value: string) => !!value || "State is required" }
              : undefined
          }
          render={({ field }) => (
            <Select
              value={field.value}
              onValueChange={(value) => {
                field.onChange(value);
                // A city belongs to one state, so changing the state clears it.
                setValue(cityField, "" as PathValue<T, Path<T>>, {
                  shouldValidate: false,
                });
                clearErrors(stateField);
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
      </FormField>

      <FormField
        label="City"
        error={fieldErrors.city?.message as string | undefined}
        required={required}
      >
        <Controller
          name={cityField}
          control={control}
          rules={
            required
              ? { validate: (value: string) => !!value || "City is required" }
              : undefined
          }
          render={({ field }) => (
            <Select
              value={field.value}
              onValueChange={(value) => {
                field.onChange(value);
                clearErrors(cityField);
              }}
              onOpenChange={(open) => {
                if (!open) field.onBlur();
              }}
              disabled={!selectedState}
            >
              <SelectTrigger>
                <SelectValue
                  placeholder={selectedState ? "Select city" : "Select state first"}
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
      </FormField>
    </>
  );
}