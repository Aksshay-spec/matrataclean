//server/modules/requestDocument/services/requestDocument.service.ts
import { randomUUID } from "crypto";
import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { notificationService } from "../../../shared/notification/notification.service";
import { invoiceNotificationService } from "../../../shared/notification/invoice/invoiceNotification.service";
import { REQUEST_DOCUMENT_EVENTS } from "../../../shared/logger/events/requestDocument.events";
import { PAYMENT_EVENTS } from "../../../shared/logger/events/payment.events";
import { generateDisplayCode } from "../../../shared/utils/generateDisplayCode";
import { generateDonorDocumentPdf } from "../utils/generateDonorDocumentPdf";
import { loadBankBranding } from "../utils/loadBankBranding";
import {
  generateDonorAffidavitPdf,
  type AffidavitLayout,
} from "../utils/generateDonorAffidavitPdf";
import { createCashfreeOrder, getCashfreeOrderStatus } from "../utils/cashfree";
import {
  generateSafeTreeToken,
  createSafeTreePolicy,
  getSafeTreePolicyStatus,
  isSafeTreeCreateSuccess,
  isSafeTreeStatusSuccess,
  type SafeTreeProposerData,
} from "../utils/safetree";
import {
  imagekitService,
  type UploadedFile,
} from "../../../shared/imagekit/imagekit.service";

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";

function resolveReturnUrl(
  candidate: string | undefined,
  fallback: string,
): string {
  if (!candidate) return fallback;

  try {
    const candidateUrl = new URL(candidate);
    const allowedUrl = new URL(FRONTEND_URL);

    if (candidateUrl.origin !== allowedUrl.origin) {
      return fallback;
    }

    return candidate;
  } catch {
    return fallback;
  }
}

/**
 * Extra fields SafeTree's proposal API requires that don't exist anywhere
 * on our Donor model (nominee details, PIN code). The center supplies
 * these on the "issue policy" step; we never invent or guess them.
 */
export interface IssuePolicyNomineeInput {
  nomineeName: string;
  nomineeRelation: string;
  nomineeDob: string; // "YYYY-MM-DD"
  nomineeGender: string;
  pinCode: string;
  centreCode?: string; // falls back to the center's displayCode if omitted
}

class RequestDocumentService {
  async verifyDonorByAadhaar(aadhaarNumber: string) {
    return prisma.donor.findUnique({
      where: { aadhaarNumber },
      select: {
        id: true,
        displayCode: true,
        fullName: true,
        aadhaarNumber: true,
        status: true,
      },
    });
  }

  /**
   * @param overrideDisplayCode — NEW. Optional. When provided, this is
   *   used as-is instead of generating a fresh "MATRATA-DOC-..." code.
   *   Used by donorRequestService when a DonorRequest transitions to
   *   PICKED_UP and this method is called to auto-create the matching
   *   DocumentRequest: passing the DonorRequest's own displayCode keeps
   *   the "Request Code" shown on Bills & Invoices identical to the
   *   code Admin already saw on the Donor Requests tab, instead of a
   *   disconnected-looking generated code. Every other (manual) caller
   *   omits this and gets the normal generated "DOC" code as before.
   */
  /**
   * FIXED — now accepts an optional `donorRequestId` so a DocumentRequest
   * auto-created off a DonorRequest's PICKED_UP transition is permanently
   * linked back to that exact DonorRequest (see the `donorRequestId`
   * field comment in schema.prisma). This is what lets
   * ensureDocumentRequestForPickup in donorRequest.service.ts check "does
   * THIS request already have a document request" instead of "does this
   * donor have ANY document request, ever" — the old per-donor check is
   * what silently swallowed new unpaid invoice rows for repeat donors.
   *
   * Manual "Request For Document" (Aadhaar lookup) calls from
   * requestDocument.controller.ts simply omit this argument, so those
   * DocumentRequests are created exactly as before, with
   * donorRequestId left null.
   */
  async createDocumentRequest(
    centerId: string,
    requestedById: string,
    donorId: string,
    requestId?: string,
    overrideDisplayCode?: string,
    donorRequestId?: string,
  ) {
    const donor = await prisma.donor.findUnique({ where: { id: donorId } });
    if (!donor) {
      throw new Error("Donor not found.");
    }

    const businessRule = await prisma.businessRule.findUnique({
      where: { centerId },
    });

    // Policy charge is no longer collected from the center — SafeTree
    // premium payments happen on the donor's side via the payment links.
    // We only need the platform service fee configured here.
    if (!businessRule?.costPerDonorDocument) {
      throw new Error(
        "Charges are not configured for your center. Please contact the administrator.",
      );
    }

    const id = randomUUID();
    const displayCode = overrideDisplayCode ?? generateDisplayCode(id, "DOC");

    const documentRequest = await prisma.documentRequest.create({
      data: {
        id,
        displayCode,
        centerId,
        donorId,
        requestedById,
        donorRequestId: donorRequestId ?? null,
        platformChargeAmount: businessRule.costPerDonor,
        status: "PENDING",
      },
      include: { donor: true },
    });

    await logger.logSuccess({
      module: "REQUEST_DOCUMENT",
      event: REQUEST_DOCUMENT_EVENTS.CREATE_DOCUMENT_REQUEST,
      message: "Document Request Created Successfully",
      requestId,
      metadata: {
        documentRequestId: documentRequest.id,
        donorId,
        centerId,
        donorRequestId: donorRequestId ?? null,
      },
    });

    void notificationService.notifyAdmin({
      module: "REQUEST_DOCUMENT",
      event: REQUEST_DOCUMENT_EVENTS.CREATE_DOCUMENT_REQUEST,
      title: "New Document Request Raised",
      message: `A new document request (${documentRequest.displayCode}) has been raised for donor "${documentRequest.donor.fullName}".`,
      requestId,
      centerId,
      metadata: {
        documentRequestId: documentRequest.id,
        displayCode: documentRequest.displayCode,
        donorId,
        donorName: documentRequest.donor.fullName,
        centerId,
        donorRequestId: donorRequestId ?? null,
      },
    });

    void notificationService.notifyCenter({
      module: "REQUEST_DOCUMENT",
      event: REQUEST_DOCUMENT_EVENTS.CREATE_DOCUMENT_REQUEST,
      title: "Your Document Request Was Raised",
      message: `Your document request (${documentRequest.displayCode}) has been raised for donor "${documentRequest.donor.fullName}".`,
      requestId,
      centerId,
      metadata: {
        documentRequestId: documentRequest.id,
        displayCode: documentRequest.displayCode,
        donorName: documentRequest.donor.fullName,
      },
    });

    return documentRequest;
  }

  async initiatePlatformCharge(
    id: string,
    requestId?: string,
    returnUrl?: string,
  ) {
    const documentRequest = await prisma.documentRequest.findUniqueOrThrow({
      where: { id },
      include: { center: true },
    });

    if (documentRequest.status !== "PENDING") {
      throw new Error(
        "Platform charge has already been processed for this request.",
      );
    }
    if (!documentRequest.platformChargeAmount) {
      throw new Error("Platform charge amount is not set for this request.");
    }

    const resolvedReturnUrl = resolveReturnUrl(
      returnUrl,
      `${FRONTEND_URL}/center/donor-requests/document/${id}/platform-charge`,
    );

    const order = await createCashfreeOrder({
      orderAmount: Number(documentRequest.platformChargeAmount),
      customer: {
        customerId: documentRequest.centerId,
        customerName: documentRequest.center.centerName,
        customerEmail: documentRequest.center.email ?? undefined,
        customerPhone: documentRequest.center.mobileNumber ?? "9999999999",
      },
      orderNote: `Platform charge for document request ${documentRequest.displayCode}`,
      returnUrl: resolvedReturnUrl,
    });

    await prisma.documentRequest.update({
      where: { id },
      data: {
        platformCfOrderId: order.order_id,
        platformPaymentSessionId: order.payment_session_id,
      },
    });

    await prisma.payment.create({
      data: {
        documentRequestId: id,
        type: "PLATFORM",
        amount: documentRequest.platformChargeAmount!,
        cfOrderId: order.order_id,
        paymentSessionId: order.payment_session_id,
        status: "INITIATED",
      },
    });

    await logger.logAudit({
      module: "REQUEST_DOCUMENT",
      event: PAYMENT_EVENTS.PAYMENT_INITIATED,
      message: "Platform charge payment initiated with Cashfree",
      requestId,
      metadata: {
        documentRequestId: id,
        cfOrderId: order.order_id,
        returnUrl: resolvedReturnUrl,
      },
    });

    return {
      paymentSessionId: order.payment_session_id,
      cfOrderId: order.order_id,
    };
  }

  async confirmPlatformCharge(id: string, requestId?: string) {
    const documentRequest = await prisma.documentRequest.findUniqueOrThrow({
      where: { id },
    });

    if (documentRequest.platformChargePaid) {
      return prisma.documentRequest.findUniqueOrThrow({
        where: { id },
        include: { donor: true },
      });
    }
    if (!documentRequest.platformCfOrderId) {
      throw new Error("No payment has been initiated for this request yet.");
    }

    const orderStatus = await getCashfreeOrderStatus(
      documentRequest.platformCfOrderId,
    );

    if (orderStatus.order_status !== "PAID") {
      await logger.logAudit({
        module: "REQUEST_DOCUMENT",
        event: PAYMENT_EVENTS.PAYMENT_FAILED,
        message: "Platform charge payment not yet confirmed by Cashfree",
        requestId,
        metadata: { documentRequestId: id, status: orderStatus.order_status },
      });
      void notificationService.notifyAdmin({
        module: "REQUEST_DOCUMENT",
        event: PAYMENT_EVENTS.PAYMENT_FAILED,
        title: "Payment Failed / Not Confirmed",
        message: `Platform charge payment for document request ${id} was not confirmed by Cashfree.`,
        requestId,
        centerId: documentRequest.centerId,
        metadata: {
          documentRequestId: id,
          status: orderStatus.order_status,
          centerId: documentRequest.centerId,
        },
      });
      void notificationService.notifyCenter({
        module: "REQUEST_DOCUMENT",
        event: PAYMENT_EVENTS.PAYMENT_FAILED,
        title: "Payment Not Confirmed",
        message: `Your platform charge payment for document request ${id} was not confirmed by Cashfree.`,
        requestId,
        centerId: documentRequest.centerId,
        metadata: { documentRequestId: id, status: orderStatus.order_status },
      });
      throw new Error(
        `Payment not completed yet (status: ${orderStatus.order_status}). Please complete the payment and try again.`,
      );
    }

    // Platform charge is now the ONLY charge collected from the center —
    // policy charge is no longer collected here (see class-level notes),
    // so the moment the platform charge is confirmed paid, this document
    // request is considered fully COMPLETED. This is what makes the
    // View/Download buttons appear on DonorRequests.tsx (Document
    // Request tab), since those are gated on status === "COMPLETED".
    const updated = await prisma.documentRequest.update({
      where: { id },
      data: { platformChargePaid: true, status: "COMPLETED" },
      include: { donor: true },
    });

    await prisma.payment.updateMany({
      where: {
        cfOrderId: documentRequest.platformCfOrderId!,
        type: "PLATFORM",
      },
      data: { status: "PAID", paidAt: new Date() },
    });

    await logger.logAudit({
      module: "REQUEST_DOCUMENT",
      event: PAYMENT_EVENTS.PAYMENT_SUCCESS,
      message: "Platform Charge Paid via Cashfree",
      requestId,
      metadata: {
        documentRequestId: id,
        cfOrderId: documentRequest.platformCfOrderId,
      },
    });

    void notificationService.notifyAdmin({
      module: "REQUEST_DOCUMENT",
      event: PAYMENT_EVENTS.PAYMENT_SUCCESS,
      title: "Payment Received",
      message: `Platform charge for document request ${updated.displayCode} was paid successfully via Cashfree.`,
      requestId,
      centerId: documentRequest.centerId,
      metadata: {
        documentRequestId: id,
        displayCode: updated.displayCode,
        cfOrderId: documentRequest.platformCfOrderId,
        centerId: documentRequest.centerId,
      },
    });

    void notificationService.notifyCenter({
      module: "REQUEST_DOCUMENT",
      event: PAYMENT_EVENTS.PAYMENT_SUCCESS,
      title: "Payment Received",
      message: `Your platform charge for document request ${updated.displayCode} was paid successfully via Cashfree.`,
      requestId,
      centerId: documentRequest.centerId,
      metadata: {
        documentRequestId: id,
        displayCode: updated.displayCode,
        cfOrderId: documentRequest.platformCfOrderId,
      },
    });

    // Platform charge is now paid → e-mail the invoice (PDF) to the center.
    void invoiceNotificationService.sendPlatformChargeInvoice(id, requestId);

    if (documentRequest.status !== "COMPLETED") {
      await logger.logSuccess({
        module: "REQUEST_DOCUMENT",
        event: REQUEST_DOCUMENT_EVENTS.COMPLETE_DOCUMENT_REQUEST,
        message: "Platform charge paid — document request completed",
        requestId,
        metadata: { documentRequestId: id },
      });
    }

    return updated;
  }

  /**
   * NEW — the "Use Credit Limit" option on the pre-payment gate page
   * (DocumentPlatformChargeGate.tsx). Defers the platform charge
   * instead of collecting it via Cashfree: platformChargePaid and
   * status are left untouched (still false / PENDING), so this row
   * keeps counting against the center's BusinessRule.creditLimit
   * exactly like any other unpaid platform charge already does via
   * creditLimitService.getStatus()'s `pendingCount`. All this call
   * does is flip `paidUsingCredit` so the center's Donor Requests tab
   * can render "Paid using credit" / "Under process" / "Upload Policy"
   * for this specific request instead of the plain Pending badge.
   */
  async useCreditForPlatformCharge(
    id: string,
    centerId: string,
    requestId?: string,
  ) {
    const documentRequest = await prisma.documentRequest.findUniqueOrThrow({
      where: { id },
    });

    if (documentRequest.centerId !== centerId) {
      throw new Error("Not authorized for this document request.");
    }

    if (documentRequest.platformChargePaid) {
      throw new Error("Platform charge has already been paid for this request.");
    }

    if (documentRequest.paidUsingCredit) {
      // Already deferred to credit earlier — idempotent no-op, just
      // return the current row.
      return prisma.documentRequest.findUniqueOrThrow({
        where: { id },
        include: { donor: true },
      });
    }

    const businessRule = await prisma.businessRule.findUnique({
      where: { centerId },
      select: { creditLimit: true },
    });
    const creditLimit = businessRule?.creditLimit
      ? Number(businessRule.creditLimit)
      : null;

    if (creditLimit === null || creditLimit <= 0) {
      throw new Error(
        "No credit limit has been configured for your center. Please pay the platform charge directly.",
      );
    }

    // FIXED — must check how many credits are already actually *used*
    // (paidUsingCredit=true and still unresolved) against creditLimit,
    // not how many document requests are merely PENDING in general
    // (that count includes this very request plus any others still
    // deciding between "pay directly" / "use credit", which aren't
    // consuming a credit slot yet). Otherwise a center with e.g. a
    // creditLimit of 2 and only 1 credit actually used would be wrongly
    // blocked from using its 2nd one.
    const usedCreditCount = await prisma.documentRequest.count({
      where: { centerId, paidUsingCredit: true, status: "PENDING" },
    });

    if (usedCreditCount >= creditLimit) {
      throw new Error(
        `You've reached your credit limit of ${creditLimit}. Please clear your pending credit-based payments before using credit again.`,
      );
    }

    const updated = await prisma.documentRequest.update({
      where: { id },
      data: { paidUsingCredit: true },
      include: { donor: true },
    });

    await logger.logSuccess({
      module: "REQUEST_DOCUMENT",
      event: REQUEST_DOCUMENT_EVENTS.USE_CREDIT_LIMIT_PLATFORM_CHARGE,
      message: "Platform charge deferred using center's credit limit",
      requestId,
      metadata: { documentRequestId: id, centerId, creditLimit, usedCreditCount },
    });

    void notificationService.notifyCenter({
      module: "REQUEST_DOCUMENT",
      event: REQUEST_DOCUMENT_EVENTS.USE_CREDIT_LIMIT_PLATFORM_CHARGE,
      title: "Platform Charge Deferred",
      message: `Platform charge for document request ${updated.displayCode} will be paid using your credit limit.`,
      requestId,
      centerId,
      metadata: { documentRequestId: id, displayCode: updated.displayCode },
    });

    return updated;
  }

  /**
   * Cashfree webhook — platform charge only. Policy charge is no longer
   * collected from the center, so there is nothing else to match here.
   * Same as confirmPlatformCharge: paying the platform charge is the
   * only remaining step, so the request goes straight to COMPLETED.
   */
  async handleCashfreeWebhook(payload: any, requestId?: string) {
    const cfOrderId: string | undefined = payload?.data?.order?.order_id;
    const orderStatus: string | undefined =
      payload?.data?.order?.order_status ??
      payload?.data?.payment?.payment_status;

    const isPaid =
      payload?.type === "PAYMENT_SUCCESS_WEBHOOK" || orderStatus === "PAID";
    if (!cfOrderId || !isPaid) return;

    const platformMatch = await prisma.documentRequest.findFirst({
      where: { platformCfOrderId: cfOrderId },
    });
    if (platformMatch && !platformMatch.platformChargePaid) {
      await prisma.documentRequest.update({
        where: { id: platformMatch.id },
        data: { platformChargePaid: true, status: "COMPLETED" },
      });

      await prisma.payment.updateMany({
        where: { cfOrderId, type: "PLATFORM" },
        data: { status: "PAID", paidAt: new Date() },
      });

      await logger.logAudit({
        module: "REQUEST_DOCUMENT",
        event: PAYMENT_EVENTS.PAYMENT_SUCCESS,
        message: "Platform Charge confirmed via Cashfree webhook",
        requestId,
        metadata: { documentRequestId: platformMatch.id, cfOrderId },
      });

      void notificationService.notifyAdmin({
        module: "REQUEST_DOCUMENT",
        event: PAYMENT_EVENTS.PAYMENT_SUCCESS,
        title: "Payment Received",
        message: `Platform charge for document request ${platformMatch.displayCode} was confirmed via Cashfree webhook.`,
        requestId,
        centerId: platformMatch.centerId,
        metadata: {
          documentRequestId: platformMatch.id,
          displayCode: platformMatch.displayCode,
          cfOrderId,
          centerId: platformMatch.centerId,
        },
      });

      void notificationService.notifyCenter({
        module: "REQUEST_DOCUMENT",
        event: PAYMENT_EVENTS.PAYMENT_SUCCESS,
        title: "Payment Received",
        message: `Your platform charge for document request ${platformMatch.displayCode} was confirmed via Cashfree webhook.`,
        requestId,
        centerId: platformMatch.centerId,
        metadata: {
          documentRequestId: platformMatch.id,
          displayCode: platformMatch.displayCode,
          cfOrderId,
        },
      });

      // Platform charge is now paid → e-mail the invoice (PDF) to the center.
      void invoiceNotificationService.sendPlatformChargeInvoice(
        platformMatch.id,
        requestId,
      );
    }
  }

  // ─── SafeTree insurance issuance ────────────────────────────────────────

  /**
   * Builds the payload SafeTree's API 2 expects from our Donor row plus
   * the nominee/PIN details the center supplies at issuance time (these
   * don't exist anywhere on our own Donor model).
   */
  private buildSafeTreeProposerData(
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
    nominee: IssuePolicyNomineeInput,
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
   * Called once the center has chosen the PLATFORM policy source (no
   * separate policy-charge payment required from the center anymore).
   * Creates the real insurance proposal with SafeTree and stores the
   * payment links the DONOR pays the premium on directly.
   */
  async issueInsurancePolicy(
    id: string,
    nominee: IssuePolicyNomineeInput,
    requestId?: string,
  ) {
    const documentRequest = await prisma.documentRequest.findUniqueOrThrow({
      where: { id },
      include: { donor: true, center: true },
    });

    if (!documentRequest.platformChargePaid) {
      throw new Error("Please complete the platform charge payment first.");
    }
    if (documentRequest.policySource !== "PLATFORM") {
      throw new Error(
        "This request is not set up to issue a policy through our platform.",
      );
    }
    if (documentRequest.safetreeInsuredPersonId) {
      // Already issued — return as-is rather than creating a duplicate proposal.
      return documentRequest;
    }

    const accessToken = await generateSafeTreeToken();
    const proposerData = this.buildSafeTreeProposerData(
      documentRequest.donor,
      documentRequest.center.displayCode,
      nominee,
    );

    const result = await createSafeTreePolicy(accessToken, proposerData);

    if (!isSafeTreeCreateSuccess(result)) {
      await prisma.documentRequest.update({
        where: { id },
        data: { safetreeLastError: result.status_description },
      });

      await logger.logAudit({
        module: "REQUEST_DOCUMENT",
        event: PAYMENT_EVENTS.PAYMENT_FAILED,
        message: "SafeTree policy proposal creation failed",
        requestId,
        metadata: {
          documentRequestId: id,
          statusDescription: result.status_description,
          insurerError: (result as any).insurer_error,
        },
      });

      throw new Error(
        (result as any).insurer_error || result.status_description,
      );
    }

    const updated = await prisma.documentRequest.update({
      where: { id },
      data: {
        safetreeInsuredPersonId: String(result.Insured_person_id),
        healthPaymentLink: result.health_payment_link,
        lifePaymentLink: result.life_payment_link,
        safetreeProposalCreatedAt: new Date(),
        safetreeLastError: null,
        status: "POLICY_PROPOSAL_CREATED",
      },
      include: { donor: true },
    });

    await logger.logSuccess({
      module: "REQUEST_DOCUMENT",
      event: REQUEST_DOCUMENT_EVENTS.ISSUE_INSURANCE_POLICY,
      message: "SafeTree policy proposal created",
      requestId,
      metadata: {
        documentRequestId: id,
        insuredPersonId: result.Insured_person_id,
      },
    });

    void notificationService.notifyAdmin({
      module: "REQUEST_DOCUMENT",
      event: REQUEST_DOCUMENT_EVENTS.ISSUE_INSURANCE_POLICY,
      title: "Insurance Policy Proposal Created",
      message: `A SafeTree policy proposal was created for document request ${updated.displayCode}.`,
      requestId,
      centerId: updated.centerId,
      metadata: { documentRequestId: id, displayCode: updated.displayCode },
    });

    void notificationService.notifyCenter({
      module: "REQUEST_DOCUMENT",
      event: REQUEST_DOCUMENT_EVENTS.ISSUE_INSURANCE_POLICY,
      title: "Insurance Policy Proposal Created",
      message: `A SafeTree policy proposal was created for your document request ${updated.displayCode}.`,
      requestId,
      centerId: updated.centerId,
      metadata: { documentRequestId: id, displayCode: updated.displayCode },
    });

    return updated;
  }

  /**
   * API 3 for a single request — called by the cron job (see
   * cron/policyStatusCron.ts), but also exposed so a center/admin can
   * force a manual refresh from the UI.
   * Flips the request to COMPLETED once both the health and life
   * policies come back "Issued".
   */
  async refreshSafetreePolicyStatus(id: string, requestId?: string) {
    const documentRequest = await prisma.documentRequest.findUniqueOrThrow({
      where: { id },
    });

    if (!documentRequest.safetreeInsuredPersonId) {
      throw new Error(
        "No SafeTree policy proposal exists for this request yet.",
      );
    }

    const accessToken = await generateSafeTreeToken();
    const result = await getSafeTreePolicyStatus(
      accessToken,
      documentRequest.safetreeInsuredPersonId,
    );

    if (!isSafeTreeStatusSuccess(result)) {
      await logger.logAudit({
        module: "REQUEST_DOCUMENT",
        event: PAYMENT_EVENTS.PAYMENT_FAILED,
        message: "SafeTree policy status check failed",
        requestId,
        metadata: {
          documentRequestId: id,
          statusDescription: result.status_description,
        },
      });
      throw new Error(result.status_description);
    }

    const bothIssued =
      result.health_policy.status === "Issued" &&
      result.life_policy.status === "Issued";

    const updated = await prisma.documentRequest.update({
      where: { id },
      data: {
        healthPolicyStatus: result.health_policy.status,
        healthPolicyNo: result.health_policy.policy_no,
        healthPolicyStartDate: result.health_policy.policy_start_date,
        healthPolicyEndDate: result.health_policy.policy_end_date,
        healthPolicySumInsured: result.health_policy.sum_insured,
        healthPolicyPremium: result.health_policy.premium,
        healthPolicyPdfUrl: result.health_policy.policy_pdf_url,

        lifePolicyStatus: result.life_policy.status,
        lifePolicyNo: result.life_policy.policy_no,
        lifePolicyStartDate: result.life_policy.policy_start_date,
        lifePolicyEndDate: result.life_policy.policy_end_date,
        lifePolicySumInsured: result.life_policy.sum_insured,
        lifePolicyPremium: result.life_policy.premium,
        lifePolicyPdfUrl: result.life_policy.policy_pdf_url,

        safetreeLastCheckedAt: new Date(),
        status: bothIssued ? "COMPLETED" : documentRequest.status,
      },
      include: { donor: true },
    });

    if (bothIssued && documentRequest.status !== "COMPLETED") {
      await logger.logSuccess({
        module: "REQUEST_DOCUMENT",
        event: REQUEST_DOCUMENT_EVENTS.COMPLETE_DOCUMENT_REQUEST,
        message: "Both SafeTree policies issued — document request completed",
        requestId,
        metadata: { documentRequestId: id },
      });
    }

    return updated;
  }

  /**
   * Used by the cron job to find every request that has an open SafeTree
   * proposal still awaiting issuance.
   */
  async getRequestsAwaitingSafeTreeIssuance() {
    return prisma.documentRequest.findMany({
      where: {
        safetreeInsuredPersonId: { not: null },
        status: "POLICY_PROPOSAL_CREATED",
      },
      select: { id: true, displayCode: true },
    });
  }

  // ─── Everything below is unchanged ─────────────────────────────────────

  async completeDocumentRequest(id: string, requestId?: string) {
    const existing = await prisma.documentRequest.findUniqueOrThrow({
      where: { id },
    });

    if (!existing.platformChargePaid) {
      throw new Error("Platform charge must be completed before submitting.");
    }

    const updated = await prisma.documentRequest.update({
      where: { id },
      data: { status: "COMPLETED" },
      include: { donor: true },
    });

    await logger.logSuccess({
      module: "REQUEST_DOCUMENT",
      event: REQUEST_DOCUMENT_EVENTS.COMPLETE_DOCUMENT_REQUEST,
      message: "Document Request Completed",
      requestId,
      metadata: { documentRequestId: id },
    });

    void notificationService.notifyAdmin({
      module: "REQUEST_DOCUMENT",
      event: REQUEST_DOCUMENT_EVENTS.COMPLETE_DOCUMENT_REQUEST,
      title: "Document Request Completed",
      message: `Document request ${updated.displayCode} for donor "${updated.donor.fullName}" has been completed.`,
      requestId,
      centerId: updated.centerId,
      metadata: { documentRequestId: id, displayCode: updated.displayCode },
    });

    void notificationService.notifyCenter({
      module: "REQUEST_DOCUMENT",
      event: REQUEST_DOCUMENT_EVENTS.COMPLETE_DOCUMENT_REQUEST,
      title: "Your Document Request Completed",
      message: `Your document request ${updated.displayCode} for donor "${updated.donor.fullName}" has been completed.`,
      requestId,
      centerId: updated.centerId,
      metadata: { documentRequestId: id, displayCode: updated.displayCode },
    });

    return updated;
  }

  async getDocumentRequestById(id: string) {
    return prisma.documentRequest.findUnique({
      where: { id },
      include: {
        donor: {
          include: { medicalDetails: true },
        },
        center: { select: { id: true, centerName: true, displayCode: true } },
      },
    });
  }

  async getAllDocumentRequests(centerId?: string) {
    return prisma.documentRequest.findMany({
      where: centerId ? { centerId } : undefined,
      include: {
        donor: {
          select: {
            id: true,
            displayCode: true,
            fullName: true,
            aadhaarNumber: true,
            status: true,
            requests: {
              select: { id: true, status: true },
              orderBy: { updatedAt: "desc" },
              take: 1,
            },
            spouseName: true,
            dateOfBirth: true,
            maritalStatus: true,
            religion: true,
            qualification: true,
            occupation: true,
            monthlyIncome: true,
            mobileNumber: true,
            email: true,
            address: true,
            city: true,
            state: true,
            photoUrl: true,
            height: true,
            weight: true,
            bodyBuilt: true,
            hairColour: true,
            eyeColour: true,
            skinTone: true,
            numberOfChildren: true,
            doctorName: true,
            counsellorName: true,
            clinicName: true,
            clinicAddress: true,
            clinicRegistrationNo: true,
            consultationDate: true,
            recruitmentDate: true,
            supplyDate: true,
            formFiledBy: true,
            placeOfBirth: true,
            spouseEducation: true,
            spouseOccupation: true,
            numberOfDeliveries: true,
            numberOfAbortions: true,
            menstrualHistory: true,
            contraceptiveHistory: true,
            recruiterName: true,
            artClinicRegistrationNo: true,
            receiptNumber: true,
            medicalDetails: true,
          },
        },
        center: {
          select: { id: true, centerName: true, displayCode: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async generatePdf(id: string, requestId?: string) {
    const documentRequest = await prisma.documentRequest.findUnique({
      where: { id },
      include: {
        donor: {
          include: { medicalDetails: true },
        },
      },
    });

    if (!documentRequest) {
      throw new Error("Document request not found.");
    }
    // UPDATED — previously required status === "COMPLETED". Now also
    // allows download once the platform charge is resolved (paid
    // directly, or deferred via "Use Credit Limit"), matching the
    // center's Document Requests tab, which shows View/Download as soon
    // as platformChargePaid or paidUsingCredit is true.
    if (
      documentRequest.status !== "COMPLETED" &&
      !documentRequest.platformChargePaid &&
      !documentRequest.paidUsingCredit
    ) {
      throw new Error("This document request has not been completed yet.");
    }

    // NEW — if the donor request behind this document was approved under a
    // bank, brand the PDF with that bank (name, theme colour, logo/stamp,
    // signature). Otherwise it stays Matrata's default document.
    let branding: Awaited<ReturnType<typeof loadBankBranding>> = null;
    if (documentRequest.donorRequestId) {
      const donorRequest = await prisma.donorRequest.findUnique({
        where: { id: documentRequest.donorRequestId },
        select: { bankId: true },
      });
      branding = await loadBankBranding(donorRequest?.bankId);
    }

    const buffer = await generateDonorDocumentPdf(
      documentRequest.donor,
      branding,
    );

    await logger.logAudit({
      module: "REQUEST_DOCUMENT",
      event: REQUEST_DOCUMENT_EVENTS.DOWNLOAD_DOCUMENT,
      message: "Donor Document PDF Downloaded",
      requestId,
      metadata: { documentRequestId: id },
    });

    return { buffer, donorName: documentRequest.donor.fullName };
  }

  // Separate download — the Donor's Affidavit, as its own standalone PDF
  // rather than an extra page tacked onto generatePdf() above.
  async generateAffidavitPdf(
    id: string,
    requestId?: string,
    layout: AffidavitLayout = "full",
  ) {
    const documentRequest = await prisma.documentRequest.findUnique({
      where: { id },
      include: {
        donor: true,
      },
    });

    if (!documentRequest) {
      throw new Error("Document request not found.");
    }
    // UPDATED — same relaxed rule as generatePdf() above: platform
    // charge resolved (paid, or deferred via credit) is enough, not
    // only a fully "COMPLETED" request.
    if (
      documentRequest.status !== "COMPLETED" &&
      !documentRequest.platformChargePaid &&
      !documentRequest.paidUsingCredit
    ) {
      throw new Error("This document request has not been completed yet.");
    }

    const buffer = await generateDonorAffidavitPdf(
      documentRequest.donor,
      layout,
    );

    await logger.logAudit({
      module: "REQUEST_DOCUMENT",
      event: REQUEST_DOCUMENT_EVENTS.DOWNLOAD_DOCUMENT,
      message: "Donor Affidavit PDF Downloaded",
      requestId,
      metadata: { documentRequestId: id },
    });

    return { buffer, donorName: documentRequest.donor.fullName };
  }

  async choosePolicySource(
    id: string,
    policySource: "PLATFORM" | "SELF_UPLOADED",
    requestId?: string,
  ) {
    const documentRequest = await prisma.documentRequest.findUniqueOrThrow({
      where: { id },
    });

    if (!documentRequest.platformChargePaid) {
      throw new Error("Please complete the platform charge payment first.");
    }
    if (documentRequest.policyDocumentStatus === "PENDING") {
      throw new Error("Your policy document is already under review.");
    }
    if (documentRequest.policyDocumentStatus === "APPROVED") {
      throw new Error(
        "Policy document has already been approved for this request.",
      );
    }

    const updated = await prisma.documentRequest.update({
      where: { id },
      data: { policySource },
      include: { donor: true },
    });

    await logger.logAudit({
      module: "REQUEST_DOCUMENT",
      event: REQUEST_DOCUMENT_EVENTS.CHOOSE_POLICY_SOURCE,
      message: `Center chose policy source: ${policySource}`,
      requestId,
      metadata: { documentRequestId: id, policySource },
    });

    return updated;
  }

  // ─── Center-uploaded document — NEW ──────────────────────────────────
  // A completely separate document from the policy-document review flow
  // above: any file the center itself wants to keep against this
  // request, stored in ImageKit under center-documents/<id>. No status
  // gating (unlike the policy document) — the center can upload or
  // re-upload at any point once the request exists.
  async uploadCenterDocument(
    id: string,
    centerId: string,
    file: UploadedFile,
    requestId?: string,
  ) {
    const documentRequest = await prisma.documentRequest.findUniqueOrThrow({
      where: { id },
    });

    if (documentRequest.centerId !== centerId) {
      throw new Error(
        "You are not authorized to upload a document for this request.",
      );
    }

    // Re-upload: delete the previously stored file first, so this never
    // accumulates one ImageKit file per upload attempt.
    if (documentRequest.centerDocumentFileId) {
      await imagekitService.deleteFile(
        documentRequest.centerDocumentFileId,
        requestId,
      );
    }

    const uploaded = await imagekitService.uploadFile(
      file,
      `center-documents/${id}`,
      requestId,
    );

    const updated = await prisma.documentRequest.update({
      where: { id },
      data: {
        centerDocumentUrl: uploaded.url,
        centerDocumentFileId: uploaded.fileId,
        centerDocumentName: file.originalname,
        centerDocumentUploadedAt: new Date(),
      },
      include: { donor: true },
    });

    await logger.logSuccess({
      module: "REQUEST_DOCUMENT",
      event: REQUEST_DOCUMENT_EVENTS.UPLOAD_CENTER_DOCUMENT,
      message: documentRequest.centerDocumentFileId
        ? "Center document re-uploaded"
        : "Center document uploaded",
      requestId,
      metadata: { documentRequestId: id, url: uploaded.url },
    });

    return updated;
  }

  /** Streams the center-uploaded document back through our own server
   * (rather than the frontend linking straight to the ImageKit URL) so
   * the browser reliably downloads it — with the original file name —
   * instead of possibly just navigating to it. */
  async downloadCenterDocument(
    id: string,
    centerId: string,
    requestId?: string,
  ): Promise<{ buffer: Buffer; fileName: string; contentType: string }> {
    const documentRequest = await prisma.documentRequest.findUniqueOrThrow({
      where: { id },
    });

    if (documentRequest.centerId !== centerId) {
      throw new Error(
        "You are not authorized to download this document.",
      );
    }
    if (!documentRequest.centerDocumentUrl) {
      throw new Error("No document has been uploaded for this request yet.");
    }

    const response = await fetch(documentRequest.centerDocumentUrl);
    if (!response.ok) {
      throw new Error(
        `Failed to fetch the stored document (status ${response.status}).`,
      );
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    const contentType =
      response.headers.get("content-type") || "application/octet-stream";

    await logger.logSuccess({
      module: "REQUEST_DOCUMENT",
      event: REQUEST_DOCUMENT_EVENTS.DOWNLOAD_CENTER_DOCUMENT,
      message: "Center document downloaded",
      requestId,
      metadata: { documentRequestId: id },
    });

    return {
      buffer,
      fileName: documentRequest.centerDocumentName || `document-${id}`,
      contentType,
    };
  }

  async uploadPolicyDocument(
    id: string,
    file: UploadedFile,
    requestId?: string,
  ) {
    const documentRequest = await prisma.documentRequest.findUniqueOrThrow({
      where: { id },
    });

    if (!documentRequest.platformChargePaid) {
      throw new Error("Please complete the platform charge payment first.");
    }
    if (documentRequest.policySource !== "SELF_UPLOADED") {
      throw new Error(
        "This request is not set up to accept a self-purchased policy document.",
      );
    }
    if (documentRequest.policyDocumentStatus === "PENDING") {
      throw new Error(
        "A policy document is already under review for this request.",
      );
    }
    if (documentRequest.policyDocumentStatus === "APPROVED") {
      throw new Error(
        "Policy document has already been approved for this request.",
      );
    }

    const uploaded = await imagekitService.uploadFile(
      file,
      `policy-documents/${id}`,
      requestId,
    );

    const updated = await prisma.documentRequest.update({
      where: { id },
      data: {
        policyDocumentUrl: uploaded.url,
        policyDocumentFileId: uploaded.fileId,
        policyDocumentStatus: "PENDING",
        policyDocumentRemarks: null,
        policyDocumentUploadedAt: new Date(),
        policyDocumentReviewedAt: null,
        policyDocumentReviewedById: null,
        status: "POLICY_DOCUMENT_SUBMITTED",
      },
      include: { donor: true },
    });

    await logger.logSuccess({
      module: "REQUEST_DOCUMENT",
      event: REQUEST_DOCUMENT_EVENTS.UPLOAD_POLICY_DOCUMENT,
      message: "Self-purchased policy document submitted for review",
      requestId,
      metadata: { documentRequestId: id, url: uploaded.url },
    });

    return updated;
  }

  async reviewPolicyDocument(
    id: string,
    status: "APPROVED" | "REJECTED",
    policyId: string,
    remarks: string | undefined,
    reviewedById: string | undefined,
    requestId?: string,
  ) {
    const documentRequest = await prisma.documentRequest.findUniqueOrThrow({
      where: { id },
    });

    if (documentRequest.policyDocumentStatus !== "PENDING") {
      throw new Error("This request has no policy document awaiting review.");
    }

    const updated = await prisma.documentRequest.update({
      where: { id },
      data: {
        policyId,
        policyDocumentStatus: status,
        policyDocumentRemarks: remarks,
        policyDocumentReviewedAt: new Date(),
        policyDocumentReviewedById: reviewedById,
        status: status === "APPROVED" ? "COMPLETED" : "PLATFORM_CHARGE_PAID",
      },
      include: { donor: true },
    });

    await logger.logAudit({
      module: "REQUEST_DOCUMENT",
      event:
        status === "APPROVED"
          ? REQUEST_DOCUMENT_EVENTS.APPROVE_POLICY_DOCUMENT
          : REQUEST_DOCUMENT_EVENTS.REJECT_POLICY_DOCUMENT,
      message: `Policy document ${status.toLowerCase()}`,
      requestId,
      metadata: { documentRequestId: id, policyId, reviewedById },
    });

    const reviewEvent =
      status === "APPROVED"
        ? REQUEST_DOCUMENT_EVENTS.APPROVE_POLICY_DOCUMENT
        : REQUEST_DOCUMENT_EVENTS.REJECT_POLICY_DOCUMENT;

    void notificationService.notifyAdmin({
      module: "REQUEST_DOCUMENT",
      event: reviewEvent,
      title: `Policy Document ${status === "APPROVED" ? "Approved" : "Rejected"}`,
      message: `Policy document for "${updated.donor.fullName}" (${updated.displayCode}) was ${status.toLowerCase()}.`,
      requestId,
      centerId: updated.centerId,
      metadata: {
        documentRequestId: id,
        displayCode: updated.displayCode,
        policyId,
        remarks,
      },
    });

    void notificationService.notifyCenter({
      module: "REQUEST_DOCUMENT",
      event: reviewEvent,
      title: `Your Policy Document Was ${status === "APPROVED" ? "Approved" : "Rejected"}`,
      message: `The policy document you submitted for "${updated.donor.fullName}" (${updated.displayCode}) was ${status.toLowerCase()}.`,
      requestId,
      centerId: updated.centerId,
      metadata: {
        documentRequestId: id,
        displayCode: updated.displayCode,
        policyId,
        remarks,
      },
    });

    return updated;
  }

  async getPendingPolicyDocuments() {
    return prisma.documentRequest.findMany({
      where: { policyDocumentStatus: "PENDING" },
      include: {
        donor: { select: { id: true, displayCode: true, fullName: true } },
        center: { select: { id: true, centerName: true, displayCode: true } },
      },
      orderBy: { policyDocumentUploadedAt: "asc" },
    });
  }

  async getPaymentHistory(id: string) {
    const documentRequest = await prisma.documentRequest.findUniqueOrThrow({
      where: { id },
      include: {
        donor: {
          select: {
            id: true,
            displayCode: true,
            fullName: true,
            aadhaarNumber: true,
            requests: {
              select: { id: true, status: true },
              orderBy: { updatedAt: "desc" },
              take: 1,
            },
          },
        },
        center: {
          select: { id: true, displayCode: true, centerName: true },
        },
        payments: { orderBy: { createdAt: "desc" } },
      },
    });
    return documentRequest;
  }
}

export const requestDocumentService = new RequestDocumentService();