// src/hooks/useSpouseNominee.ts
//
// NEW — drives the "Mark spouse as nominee" checkbox on the three add-donor
// pages (DonorCreate, CenterAddDonor, AgentDonorCreate).
//
// Ticking the checkbox auto-fills the Nominee Details inputs:
//   • Nominee Name                 <- the spouse's name
//   • Relation to Donor            <- "Husband"
//   • Nominee Gender               <- "Male"
//   • Permanent Address PIN Code   <- the PIN found in the donor's address
// (Nominee Date of Birth can't be filled in — the spouse's DOB isn't
// collected anywhere on the form — so it is left for the user.)
//
// While the box is ticked all five nominee fields are mandatory — the pages
// enforce that in each field's `validate` rule; this hook clears any stale
// "required" errors whenever the box is toggled.
//
// Every input stays fully editable. The hook remembers exactly what IT
// filled in, so it never overwrites something the user typed themselves:
//   • while ticked, the name / PIN keep following the spouse-name / address
//     fields, but only if the user hasn't changed them by hand;
//   • un-ticking clears only the values the hook filled in.

import { useEffect, useRef } from "react";
import type { UseFormReturn } from "react-hook-form";
import {
  NOMINEE_FIELD_NAMES,
  SPOUSE_NOMINEE_GENDER,
  SPOUSE_NOMINEE_RELATION,
  extractPinCode,
} from "@/lib/donorFormHelpers";

type NomineeField =
  | "nomineeName"
  | "nomineeRelation"
  | "nomineeGender"
  | "nomineePinCode";

// The slice of the donor form this hook reads / writes.
type NomineeFormValues = {
  spouseName: string;
  address: string;
  isSpouseNominee: boolean;
  nomineeName: string;
  nomineeRelation: string;
  nomineeDob: string;
  nomineeGender: string;
  nomineePinCode: string;
};

type FormApi = Pick<
  UseFormReturn<any>,
  "watch" | "getValues" | "setValue" | "clearErrors"
>;

export function useSpouseNominee(form: FormApi) {
  // The page's form has many more fields than the ones used here; narrow it
  // to just the ones this hook cares about.
  const { watch, getValues, setValue, clearErrors } =
    form as unknown as Pick<
      UseFormReturn<NomineeFormValues>,
      "watch" | "getValues" | "setValue" | "clearErrors"
    >;

  const isSpouseNominee = watch("isSpouseNominee");
  const spouseName = watch("spouseName");
  const address = watch("address");

  // What we (not the user) last put into each nominee field.
  const autoFilled = useRef<Partial<Record<NomineeField, string>>>({});

  const autoFill = (field: NomineeField, value: string) => {
    setValue(field, value, { shouldDirty: true });
    autoFilled.current[field] = value;
  };

  // Call from the checkbox's onChange, after updating the checkbox itself.
  const handleToggle = (checked: boolean) => {
    // Ticking makes the fields mandatory, unticking makes them optional
    // again — either way, drop any error left over from the other state.
    clearErrors([...NOMINEE_FIELD_NAMES]);

    if (checked) {
      // Ticking the box is an explicit "the spouse is the nominee", so the
      // name / relation / gender are set even if something was typed before.
      autoFill("nomineeName", (getValues("spouseName") ?? "").trim());
      autoFill("nomineeRelation", SPOUSE_NOMINEE_RELATION);
      autoFill("nomineeGender", SPOUSE_NOMINEE_GENDER);

      // The PIN is only filled if there's nothing of the user's own there.
      const pin = extractPinCode(getValues("address"));
      const currentPin = getValues("nomineePinCode");
      if (pin && (!currentPin || currentPin === autoFilled.current.nomineePinCode)) {
        autoFill("nomineePinCode", pin);
      }
      return;
    }

    // Un-ticked: undo only what we filled in and the user hasn't edited.
    (Object.keys(autoFilled.current) as NomineeField[]).forEach((field) => {
      if (getValues(field) === autoFilled.current[field]) {
        setValue(field, "", { shouldDirty: true });
      }
    });
    autoFilled.current = {};
  };

  // While ticked, keep the nominee name in step with the spouse's name
  // (covers ticking the box first and typing the spouse's name afterwards).
  useEffect(() => {
    if (!isSpouseNominee) return;
    const name = (spouseName ?? "").trim();
    const current = getValues("nomineeName");
    const last = autoFilled.current.nomineeName;
    if (name !== last && (!current || current === last)) {
      autoFill("nomineeName", name);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSpouseNominee, spouseName]);

  // Same for the PIN code, following the donor's address.
  useEffect(() => {
    if (!isSpouseNominee) return;
    const pin = extractPinCode(address);
    const current = getValues("nomineePinCode");
    const last = autoFilled.current.nomineePinCode;
    if (pin && pin !== last && (!current || current === last)) {
      autoFill("nomineePinCode", pin);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSpouseNominee, address]);

  return { isSpouseNominee: Boolean(isSpouseNominee), handleToggle };
}