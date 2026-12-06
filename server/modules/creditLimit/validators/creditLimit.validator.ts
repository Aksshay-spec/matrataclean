//server/modules/creditLimit/validators/creditLimit.validator.ts
import { z } from "zod";

// `centerId` is optional and only meaningful for ADMIN callers who want
// to check a specific center's status (e.g. from a center-management
// dashboard). CENTER-role callers ignore this and always get their own
// status — enforced in the controller, not here.
export const creditLimitStatusQuerySchema = z.object({
  centerId: z
    .string()
    .uuid("centerId must be a valid id")
    .optional(),
});

export type CreditLimitStatusQuery = z.infer<
  typeof creditLimitStatusQuerySchema
>;