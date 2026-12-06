// server/modules/policyCharge/services/policyCharge.service.ts
//
// NEW module — Admin "Policy Payments" feature.
//
// Deliberately self-contained: every query here is written directly
// against Prisma rather than importing from
// requestDocument.service.ts / donorRequest.service.ts. The only thing
// borrowed from the requestDocument module is its SafeTree HTTP client
// (server/modules/requestDocument/utils/safetree.ts), which is a
// stateless, generic wrapper around the 3 SafeTree APIs (Token /
// Generate Policy Proposal / Customer Policy Status) documented in
// "SafeTree Webhook API Integration Guide" -- it does not touch the
// database itself, so importing it is read-only reuse, not coupling.
//
// This keeps this feature's reads and writes fully isolated from the
// existing platform-charge and center-driven SafeTree-issuance flows:
// nothing in this file can change `status`, `platformChargePaid`, or
// any of the existing healthPolicy*/lifePolicy*/safetree* columns
// those flows own -- it only ever reads/writes the parallel
// `policyCharge*` columns added alongside them.

import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { POLICY_CHARGE_EVENTS } from "../../../shared/logger/events/policyCharge.events";
import { PAYMENT_EVENTS } from "../../../shared/logger/events/payment.events";
import { invoiceNotificationService } from "../../../shared/notification/invoice/invoiceNotification.service";
import type { PolicyChargeNomineeInput } from "../types/policyCharge.types";
import {
  generateSafeTreeToken,
  createSafeTreePolicy,
  getSafeTreePolicyStatus,
  isSafeTreeCreateSuccess,
  isSafeTreeStatusSuccess,
  type SafeTreeProposerData,
} from "../../requestDocument/utils/safetree";

const CENTER_SELECT = {
  id: true,
  centerName: true,
  displayCode: true,
  user: { select: { state: true, city: true } },
} as const;

const DONOR_SELECT = {
  id: true,
  displayCode: true,
  fullName: true,
  aadhaarNumber: true,
  // NEW — lets the "Pay Policy Charge" page auto-fill the nominee name
  // when the donor's spouse was marked as nominee at donor-creation time.
  spouseName: true,
  isSpouseNominee: true,
  // NEW — nominee details saved on the donor form. The admin "Pay Policy
  // Charge" page pre-fills its (still editable) nominee inputs from these.
  nomineeName: true,
  nomineeRelation: true,
  nomineeDob: true,
  nomineeGender: true,
  nomineePinCode: true,
} as const;

// Fuller donor shape needed only when building the SafeTree proposer
// payload (proposer_name/dob/email/mobile/address/city/state).
const DONOR_PROPOSER_SELECT = {
  fullName: true,
  dateOfBirth: true,
  email: true,
  mobileNumber: true,
  address: true,
  city: true,
  state: true,
} as const;

const SUB_AGENT_ASSIGNMENTS_INCLUDE = {
  include: {
    subAgent: {
      select: {
        id: true,
        displayCode: true,
        name: true,
        state: true,
        city: true,
        phoneNumber: true,
      },
    },
  },
  orderBy: { assignedAt: "asc" as const },
} as const;

const HISTORY_INCLUDE = {
  orderBy: { createdAt: "asc" as const },
  include: {
    changedBy: { select: { id: true, name: true, role: true } },
  },
} as const;

// Everything the Policy Payments UI needs to know about a
// DocumentRequest's policy-charge state -- the SafeTree proposal, the
// payment links, and the latest known status of both the health and
// life policies (i.e. "payment done or not, failed or what").
const DOCUMENT_REQUEST_FOR_POLICY_SELECT = {
  id: true,
  displayCode: true,
  policyChargeAmount: true,
  policyChargePaid: true,
  policyChargeStatus: true,
  policyChargePaidAt: true,

  policyChargeSafetreeInsuredPersonId: true,
  policyChargeHealthPaymentLink: true,
  policyChargeLifePaymentLink: true,
  policyChargeSafetreeProposalCreatedAt: true,
  policyChargeSafetreeLastError: true,

  policyChargeHealthPolicyStatus: true,
  policyChargeHealthPolicyNo: true,
  policyChargeHealthPolicyStartDate: true,
  policyChargeHealthPolicyEndDate: true,
  policyChargeHealthPolicySumInsured: true,
  policyChargeHealthPolicyPremium: true,
  policyChargeHealthPolicyPdfUrl: true,

  policyChargeLifePolicyStatus: true,
  policyChargeLifePolicyNo: true,
  policyChargeLifePolicyStartDate: true,
  policyChargeLifePolicyEndDate: true,
  policyChargeLifePolicySumInsured: true,
  policyChargeLifePolicyPremium: true,
  policyChargeLifePolicyPdfUrl: true,

  policyChargeSafetreeLastCheckedAt: true,
} as const;

class PolicyChargeService {
  /**
   * Powers the Admin "Policy Payments" page -- same rows/columns as
   * AdminDonorRequests.tsx's "Donor Requests" tab, plus each row's
   * linked DocumentRequest (if any) so the UI can show the real
   * SafeTree-reported policy-charge payment status.
   */
  async getPolicyPayments() {
    return prisma.donorRequest.findMany({
      include: {
        center: { select: CENTER_SELECT },
        donor: { select: DONOR_SELECT },
        subAgentAssignments: SUB_AGENT_ASSIGNMENTS_INCLUDE,
        history: HISTORY_INCLUDE,
        documentRequest: { select: DOCUMENT_REQUEST_FOR_POLICY_SELECT },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  /**
   * Loads the DocumentRequest for the "Pay Policy Charge" page -- the
   * current proposal/payment-link/status state, plus donor identity.
   */
  async getDocumentRequestForPayment(documentRequestId: string) {
    return prisma.documentRequest.findUnique({
      where: { id: documentRequestId },
      select: {
        ...DOCUMENT_REQUEST_FOR_POLICY_SELECT,
        donor: { select: DONOR_SELECT },
      },
    });
  }

  private buildProposerData(
    donor: {
      fullName: string;
      dateOfBirth: Date | null;
      email: string | null;
      mobileNumber: string | null;
      address: string | null;
      city: string | null;
      state: string | null;
    },
    centerDisplayCode: string,
    nominee: PolicyChargeNomineeInput,
  ): SafeTreeProposerData {
    const dob = donor.dateOfBirth
      ? donor.dateOfBirth.toISOString().slice(0, 10)
      : "";

    return {
      proposer_name: donor.fullName,
      proposer_dob: dob,
      proposer_email: donor.email ?? "",
      proposer_mobile: donor.mobileNumber ?? "",
      proposer_nominee_name: nominee.nomineeName,
      proposer_nominee_rel: nominee.nomineeRelation,
      perm_add1: donor.address ?? "",
      perm_add2: "",
      perm_add_pin: nominee.pinCode,
      perm_add_city: donor.city ?? "",
      perm_add_state: donor.state ?? "",
      prosper_nominee_dob: nominee.nomineeDob,
      proposer_nominee_gender: nominee.nomineeGender,
      centre_code: nominee.centreCode || centerDisplayCode,
    };
  }

  /**
   * Admin fills the nominee form -> calls SafeTree API 1 (token) + API 2
   * (create policy proposal) -> stores the returned Insured Person ID
   * and Health/Life payment links so the admin can share them with the
   * donor. This does NOT mark the charge as paid yet -- that only
   * happens once refreshPolicyChargeStatus() sees SafeTree report both
   * policies "Issued" (i.e. the donor actually paid on SafeTree's own
   * page).
   *
   * Idempotent: if a proposal already exists for this request, returns
   * the existing links instead of creating a duplicate proposal.
   */
  async initiatePolicyCharge(
    documentRequestId: string,
    nominee: PolicyChargeNomineeInput,
    paidById: string | undefined,
    requestId?: string,
  ) {
    const documentRequest = await prisma.documentRequest.findUniqueOrThrow({
      where: { id: documentRequestId },
      include: {
        donor: { select: DONOR_PROPOSER_SELECT },
        center: { select: { displayCode: true } },
      },
    });

    if (documentRequest.policyChargePaid) {
      throw new Error("Policy charge has already been paid for this request.");
    }

    if (documentRequest.policyChargeSafetreeInsuredPersonId) {
      // Already initiated -- return the existing links rather than
      // creating a duplicate SafeTree proposal.
      return prisma.documentRequest.findUniqueOrThrow({
        where: { id: documentRequestId },
        select: {
          ...DOCUMENT_REQUEST_FOR_POLICY_SELECT,
          donor: { select: DONOR_SELECT },
        },
      });
    }

    // Persist the nominee details up front so they aren't lost even if
    // the SafeTree call below fails.
    await prisma.documentRequest.update({
      where: { id: documentRequestId },
      data: {
        policyNomineeName: nominee.nomineeName,
        policyNomineeRelation: nominee.nomineeRelation,
        policyNomineeDob: nominee.nomineeDob,
        policyNomineeGender: nominee.nomineeGender,
        policyNomineePinCode: nominee.pinCode,
        policyChargePaidById: paidById,
      },
    });

    await logger.logAudit({
      module: "POLICY_CHARGE",
      event: PAYMENT_EVENTS.PAYMENT_INITIATED,
      message: "Policy charge SafeTree proposal initiated",
      requestId,
      metadata: { documentRequestId },
    });

    const accessToken = await generateSafeTreeToken();
    const proposerData = this.buildProposerData(
      documentRequest.donor,
      documentRequest.center.displayCode,
      nominee,
    );

    const result = await createSafeTreePolicy(accessToken, proposerData);

    if (!isSafeTreeCreateSuccess(result)) {
      await prisma.documentRequest.update({
        where: { id: documentRequestId },
        data: { policyChargeSafetreeLastError: result.status_description },
      });

      await logger.logAudit({
        module: "POLICY_CHARGE",
        event: PAYMENT_EVENTS.PAYMENT_FAILED,
        message: "Policy charge SafeTree proposal creation failed",
        requestId,
        metadata: {
          documentRequestId,
          statusDescription: result.status_description,
          insurerError: (result as any).insurer_error,
        },
      });

      throw new Error(
        (result as any).insurer_error || result.status_description,
      );
    }

    const updated = await prisma.documentRequest.update({
      where: { id: documentRequestId },
      data: {
        policyChargeSafetreeInsuredPersonId: String(result.Insured_person_id),
        policyChargeHealthPaymentLink: result.health_payment_link,
        policyChargeLifePaymentLink: result.life_payment_link,
        policyChargeSafetreeProposalCreatedAt: new Date(),
        policyChargeSafetreeLastError: null,
        policyChargeStatus: "POLICY_PROPOSAL_CREATED",
      },
      select: {
        ...DOCUMENT_REQUEST_FOR_POLICY_SELECT,
        donor: { select: DONOR_SELECT },
      },
    });

    await logger.logSuccess({
      module: "POLICY_CHARGE",
      event: POLICY_CHARGE_EVENTS.INITIATE_POLICY_CHARGE,
      message: "Policy charge SafeTree proposal created",
      requestId,
      metadata: {
        documentRequestId,
        insuredPersonId: result.Insured_person_id,
      },
    });

    return updated;
  }

  /**
   * API 3 (get_policy_info) for a single request -- called by the cron
   * job (see cron/policyChargeStatusCron.ts), but also exposed so an
   * admin can force a manual refresh from the Policy Payments UI.
   * Marks the policy charge as PAID once SafeTree reports both the
   * health and life policies "Issued".
   */
  async refreshPolicyChargeStatus(documentRequestId: string, requestId?: string) {
    const documentRequest = await prisma.documentRequest.findUniqueOrThrow({
      where: { id: documentRequestId },
    });

    if (!documentRequest.policyChargeSafetreeInsuredPersonId) {
      throw new Error(
        "No SafeTree policy proposal exists for this request yet.",
      );
    }

    const accessToken = await generateSafeTreeToken();
    const result = await getSafeTreePolicyStatus(
      accessToken,
      documentRequest.policyChargeSafetreeInsuredPersonId,
    );

    if (!isSafeTreeStatusSuccess(result)) {
      await prisma.documentRequest.update({
        where: { id: documentRequestId },
        data: {
          policyChargeSafetreeLastError: result.status_description,
          policyChargeSafetreeLastCheckedAt: new Date(),
        },
      });

      await logger.logAudit({
        module: "POLICY_CHARGE",
        event: PAYMENT_EVENTS.PAYMENT_FAILED,
        message: "Policy charge SafeTree status check failed",
        requestId,
        metadata: {
          documentRequestId,
          statusDescription: result.status_description,
        },
      });
      throw new Error(result.status_description);
    }

    const bothIssued =
      result.health_policy.status === "Issued" &&
      result.life_policy.status === "Issued";

    const updated = await prisma.documentRequest.update({
      where: { id: documentRequestId },
      data: {
        policyChargeHealthPolicyStatus: result.health_policy.status,
        policyChargeHealthPolicyNo: result.health_policy.policy_no,
        policyChargeHealthPolicyStartDate: result.health_policy.policy_start_date,
        policyChargeHealthPolicyEndDate: result.health_policy.policy_end_date,
        policyChargeHealthPolicySumInsured: result.health_policy.sum_insured,
        policyChargeHealthPolicyPremium: result.health_policy.premium,
        policyChargeHealthPolicyPdfUrl: result.health_policy.policy_pdf_url,

        policyChargeLifePolicyStatus: result.life_policy.status,
        policyChargeLifePolicyNo: result.life_policy.policy_no,
        policyChargeLifePolicyStartDate: result.life_policy.policy_start_date,
        policyChargeLifePolicyEndDate: result.life_policy.policy_end_date,
        policyChargeLifePolicySumInsured: result.life_policy.sum_insured,
        policyChargeLifePolicyPremium: result.life_policy.premium,
        policyChargeLifePolicyPdfUrl: result.life_policy.policy_pdf_url,

        policyChargeSafetreeLastError: null,
        policyChargeSafetreeLastCheckedAt: new Date(),

        policyChargeStatus: bothIssued
          ? "POLICY_CHARGE_PAID"
          : documentRequest.policyChargeStatus,
        policyChargePaid: bothIssued ? true : documentRequest.policyChargePaid,
        policyChargePaidAt: bothIssued
          ? new Date()
          : documentRequest.policyChargePaidAt,
      },
      select: {
        ...DOCUMENT_REQUEST_FOR_POLICY_SELECT,
        donor: { select: DONOR_SELECT },
      },
    });

    if (bothIssued && !documentRequest.policyChargePaid) {
      await logger.logSuccess({
        module: "POLICY_CHARGE",
        event: POLICY_CHARGE_EVENTS.PAY_POLICY_CHARGE,
        message:
          "Policy Charge Paid -- both health & life policies issued by SafeTree",
        requestId,
        metadata: { documentRequestId },
      });

      // Policy charge is now paid → e-mail the invoice (PDF) to the center.
      void invoiceNotificationService.sendPolicyChargeInvoice(
        documentRequestId,
        requestId,
      );
    } else {
      await logger.logAudit({
        module: "POLICY_CHARGE",
        event: POLICY_CHARGE_EVENTS.REFRESH_POLICY_CHARGE_STATUS,
        message: "Policy charge SafeTree status refreshed",
        requestId,
        metadata: {
          documentRequestId,
          healthStatus: result.health_policy.status,
          lifeStatus: result.life_policy.status,
        },
      });
    }

    return updated;
  }

  /**
   * Used by the cron job to find every request that has an open
   * SafeTree proposal still awaiting a "both issued" (paid) status.
   * Filters on `policyChargeStatus` -- NOT the shared `status` column --
   * so this never picks up (or interferes with) requests from the
   * platform's own SafeTree issuance flow.
   */
  async getRequestsAwaitingPolicyChargeStatus() {
    return prisma.documentRequest.findMany({
      where: {
        policyChargeSafetreeInsuredPersonId: { not: null },
        policyChargeStatus: "POLICY_PROPOSAL_CREATED",
      },
      select: { id: true, displayCode: true },
    });
  }
}

export const policyChargeService = new PolicyChargeService();