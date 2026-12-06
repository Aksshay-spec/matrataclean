// server/modules/donorRequest/services/donorRequest.service.ts
import { randomUUID } from "crypto";
import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { notificationService } from "../../../shared/notification/notification.service";
import { REQUEST_EVENTS } from "../../../shared/logger/events/request.events";
import { generateDisplayCode } from "../../../shared/utils/generateDisplayCode";
import { requestDocumentService } from "../../requestDocument/services/requestDocument.service";
import type {
  CreateDonorRequestInput,
  UpdateDonorRequestInput,
  RequestStatusValue,
  UnassignedForSubAgentFilters,
} from "../types/donorRequest.types";

const DONOR_SELECT = {
  id: true,
  displayCode: true,
  fullName: true,
  aadhaarNumber: true,
} as const;

const SUB_AGENT_SELECT = {
  id: true,
  displayCode: true,
  name: true,
  state: true,
  city: true,
  phoneNumber: true,
} as const;

const SUB_AGENT_ASSIGNMENTS_INCLUDE = {
  include: { subAgent: { select: SUB_AGENT_SELECT } },
  orderBy: { assignedAt: "asc" as const },
} as const;

// NEW — the bank a request was approved under (shown in the BANK column).
const BANK_SELECT = { id: true, name: true, displayCode: true } as const;

const CENTER_SELECT = {
  id: true,
  centerName: true,
  displayCode: true,
  user: { select: { state: true, city: true } },
} as const;

// The include used everywhere a request needs its status-change
// timeline attached, oldest first, with the acting user's name resolved
// so the Admin & Center flow/accordion views don't need a second call.
const HISTORY_INCLUDE = {
  orderBy: { createdAt: "asc" as const },
  include: {
    changedBy: { select: { id: true, name: true, role: true } },
  },
} as const;

// NEW — minimal shape needed to answer "has this request been billed
// yet, and is each charge paid" for the center's own Donor Requests
// list. Platform Charge (`platformChargePaid`) is written exclusively
// by requestDocument.service.ts's Cashfree flow; Policy Charge
// (`policyChargePaid`) is written exclusively by the separate
// policyCharge module's SafeTree flow (policyCharge.service.ts) — see
// the schema.prisma comment on DocumentRequest.policyChargeStatus for
// why that module reuses this same top-level `policyChargePaid` column
// instead of introducing a new one. Both columns live on the same
// DocumentRequest row (the one auto-created for this DonorRequest on
// PICKED_UP, linked via `donorRequestId`), so a single include here is
// enough to keep both center-facing columns live and in sync with
// whichever module last wrote to them.
const DOCUMENT_REQUEST_CHARGE_SELECT = {
  id: true,
  status: true,
  platformChargePaid: true,
  policyChargePaid: true,
  // NEW — surfaces the "Use Credit Limit" choice made on
  // DocumentPlatformChargeGate.tsx so the center's Donor Requests tab
  // can render "Paid using credit" / "Under process" / "Upload Policy".
  paidUsingCredit: true,
} as const;

const TERMINAL_STATUSES: RequestStatusValue[] = [
  "COMPLETED",
  "REJECTED",
  "CANCELLED",
];

class DonorRequestService {
  /**
   * FIXED — this used to be a silent, best-effort side-effect of the
   * PICKED_UP transition: if the center's BusinessRule.costPerDonorDocument
   * wasn't configured, `ensureDocumentRequestForDocumentCreation` below
   * would just console.error and swallow it, the DonorRequest would
   * still flip status, and nobody looking at the UI would ever learn why
   * no row showed up on Bills & Invoices. That's exactly the
   * "I configured it and it's still not creating a DocumentRequest"
   * symptom — there was no way to tell, from the UI, whether it silently
   * failed or is simply still processing.
   *
   * CHANGED — this whole flow (and the DocumentRequest auto-creation it
   * guards) now runs on the DOCUMENT_CREATION transition instead of
   * PICKED_UP. PICKED_UP was moved later in the RequestStatus enum and
   * is now purely informational: it only updates DonorRequest.status
   * and writes a RequestHistory row, nothing else.
   *
   * This is now checked BEFORE the DOCUMENT_CREATION transition is
   * allowed to happen at all, and if it fails, the whole status change
   * is rejected with a specific, actionable message that reaches the
   * toast on both AdminDonorRequests.tsx and DonorRequests.tsx (they
   * already render `err.response.data.message` from a failed
   * PATCH /donor-requests/:id/status). That guarantees: if a request is
   * DOCUMENT_CREATION (or later), a DocumentRequest for its donor is
   * guaranteed to exist (or already existed) — no more silent gap
   * between "status says Document Creation" and "nothing on Bills &
   * Invoices".
   *
   * Also logs exactly which centerId it looked up, since a very easy way
   * to end up here even after "configuring" billing is having set the
   * BusinessRule on a different center record than the one the request
   * actually belongs to.
   */
  private async assertDocumentBillingConfigured(centerId: string) {
    const businessRule = await prisma.businessRule.findUnique({
      where: { centerId },
      select: { costPerDonorDocument: true },
    });

    if (!businessRule?.costPerDonorDocument) {
      console.error(
        `[DonorRequest] Refusing DOCUMENT_CREATION transition — no BusinessRule.costPerDonorDocument configured for centerId=${centerId}.`,
      );
      throw new Error(
        "Cannot move this request to Document Creation yet: the platform document charge has not been configured for this center. Please set it under Center Settings (Business Rules) and try again.",
      );
    }
  }

  async createDonorRequest(
    centerId: string,
    requestedById: string,
    payload: CreateDonorRequestInput,
    requestId?: string,
  ) {
    const id = randomUUID();
    const displayCode = generateDisplayCode(id, "REQ");

    const request = await prisma.$transaction(async (tx) => {
      const createdRequest = await tx.donorRequest.create({
        data: {
          id,
          displayCode,
          centerId,
          requestedById,
          status: "REQUESTED",
          bloodGroup: payload.bloodGroup,
          remarks: payload.remarks,
        },
      });

      await tx.requestHistory.create({
        data: {
          requestId: createdRequest.id,
          oldStatus: null,
          newStatus: "REQUESTED",
          remarks: payload.remarks ?? "Request created",
          changedById: requestedById,
        },
      });

      return createdRequest;
    });

    await logger.logSuccess({
      module: "DONOR_REQUEST",
      event: REQUEST_EVENTS.CREATE_REQUEST,
      message: "Donor Request Created Successfully",
      requestId,
      metadata: {
        requestId: request.id,
        displayCode: request.displayCode,
        centerId,
      },
    });

    void notificationService.notifyAdmin({
      module: "DONOR_REQUEST",
      event: REQUEST_EVENTS.CREATE_REQUEST,
      title: "New Donor Request Raised",
      message: `A new donor request (${request.displayCode}) has been raised.`,
      requestId,
      centerId,
      metadata: {
        requestId: request.id,
        displayCode: request.displayCode,
        centerId,
        bloodGroup: payload.bloodGroup,
      },
    });

    void notificationService.notifyCenter({
      module: "DONOR_REQUEST",
      event: REQUEST_EVENTS.CREATE_REQUEST,
      title: "Your Donor Request Was Raised",
      message: `Your donor request (${request.displayCode}) has been raised successfully.`,
      requestId,
      centerId,
      metadata: {
        requestId: request.id,
        displayCode: request.displayCode,
        bloodGroup: payload.bloodGroup,
      },
    });

    return request;
  }

  /**
   * Get All Donor Requests — scoped to a single center for CENTER users,
   * and to requests assigned to them for SUB_AGENT users (via the join
   * table, instead of a single FK).
   */
  async getAllDonorRequests(centerId?: string, subAgentId?: string) {
    return prisma.donorRequest.findMany({
      where: {
        ...(centerId ? { centerId } : {}),
        ...(subAgentId
          ? { subAgentAssignments: { some: { subAgentId } } }
          : {}),
      },
      include: {
        center: { select: CENTER_SELECT },
        donor: { select: DONOR_SELECT },
        bank: { select: BANK_SELECT },
        subAgentAssignments: SUB_AGENT_ASSIGNMENTS_INCLUDE,
        // Powers the "Flow" accordion on both the Admin and Center
        // Donor Requests list pages without a per-row fetch.
        history: HISTORY_INCLUDE,
        // NEW — powers the live Platform Charge / Policy Charge columns
        // on the center's Donor Requests list. Null until the request
        // has been picked up and a DocumentRequest auto-created for it.
        documentRequest: { select: DOCUMENT_REQUEST_CHARGE_SELECT },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async getDonorRequestById(id: string) {
    return prisma.donorRequest.findUnique({
      where: { id },
      include: {
        center: { select: CENTER_SELECT },
        donor: { select: DONOR_SELECT },
        bank: { select: BANK_SELECT },
        subAgentAssignments: SUB_AGENT_ASSIGNMENTS_INCLUDE,
        history: HISTORY_INCLUDE,
        // NEW — same as getAllDonorRequests, for the single-request view.
        documentRequest: { select: DOCUMENT_REQUEST_CHARGE_SELECT },
      },
    });
  }

  async updateDonorRequest(
    id: string,
    payload: UpdateDonorRequestInput,
    requestId?: string,
  ) {
    const request = await prisma.donorRequest.update({
      where: { id },
      data: { ...payload },
    });

    await logger.logAudit({
      module: "DONOR_REQUEST",
      event: REQUEST_EVENTS.CREATE_REQUEST,
      message: "Donor Request Updated",
      requestId,
      metadata: { requestId: request.id },
    });

    void notificationService.notifyAdmin({
      module: "DONOR_REQUEST",
      event: REQUEST_EVENTS.CREATE_REQUEST,
      title: "Donor Request Updated",
      message: `Donor request (${request.displayCode}) was updated.`,
      requestId,
      centerId: request.centerId,
      metadata: { requestId: request.id, displayCode: request.displayCode },
    });

    void notificationService.notifyCenter({
      module: "DONOR_REQUEST",
      event: REQUEST_EVENTS.CREATE_REQUEST,
      title: "Your Donor Request Was Updated",
      message: `Your donor request (${request.displayCode}) was updated.`,
      requestId,
      centerId: request.centerId,
      metadata: { requestId: request.id, displayCode: request.displayCode },
    });

    return request;
  }

  // Only recommends donors that are BOTH a blood-group match for this
  // request AND have donor status "APPROVED". A donor who matches on
  // blood group but isn't yet approved will not show up in the
  // Approve-request donor list.
  async searchDonorsForBloodGroup(bloodGroup: string, query: string) {
    const normalizedBloodGroup = bloodGroup.trim().toUpperCase();
    const normalizedQuery = query.trim();

    const donors = await prisma.donor.findMany({
      where: {
        status: "APPROVED",
        ...(normalizedQuery
          ? { aadhaarNumber: { startsWith: normalizedQuery } }
          : {}),
      },
      select: {
        id: true,
        displayCode: true,
        fullName: true,
        aadhaarNumber: true,
        status: true,
        medicalDetails: { select: { bloodGroup: true } },
      },
      orderBy: { aadhaarNumber: "asc" },
      take: 50,
    });

    return donors
      .filter(
        (d) =>
          d.medicalDetails?.bloodGroup?.trim().toUpperCase() ===
          normalizedBloodGroup,
      )
      .slice(0, 15)
      .map((d) => ({
        id: d.id,
        displayCode: d.displayCode,
        fullName: d.fullName,
        aadhaarNumber: d.aadhaarNumber,
      }));
  }

  async updateRequestStatus(
    id: string,
    newStatus: RequestStatusValue,
    changedById: string | undefined,
    remarks: string | undefined,
    donorId?: string,
    requestId?: string,
    // NEW — bank the admin approved this request under (null = Matrata).
    // Only written on the APPROVED transition.
    approvedBankId: string | null = null,
  ) {
    // Fail fast, BEFORE the transaction, for the DOCUMENT_CREATION case
    // that needs a DocumentRequest to exist afterwards. See
    // assertDocumentBillingConfigured's comment for why this moved here
    // instead of staying a silent best-effort step after the fact.
    //
    // CHANGED — this used to run on the PICKED_UP transition. It now
    // runs on DOCUMENT_CREATION instead: DOCUMENT_CREATION is the new
    // step that guarantees a billing DocumentRequest exists, and
    // PICKED_UP (now later in the flow) no longer does anything beyond
    // updating the status.
    if (newStatus === "DOCUMENT_CREATION") {
      const existingForCheck = await prisma.donorRequest.findUniqueOrThrow({
        where: { id },
      });

      // Only need billing configured if THIS SPECIFIC request doesn't
      // already have a DocumentRequest tied to it (an earlier, no-op
      // re-save of an already-DOCUMENT_CREATION request) — same
      // idempotency rule ensureDocumentRequestForDocumentCreation uses
      // below.
      //
      // FIXED — this used to check `where: { donorId: ... }`, i.e. "has
      // this DONOR ever had any DocumentRequest at all". That meant a
      // repeat donor who already had an old (possibly already-paid)
      // DocumentRequest from a completely different, earlier cycle
      // would skip this check — and then also skip actually creating a
      // new DocumentRequest below, in
      // ensureDocumentRequestForDocumentCreation, for the exact same
      // reason — silently leaving the new request with no unpaid
      // invoice row on Bills & Invoices. Scoping this by
      // `donorRequestId: id` (this exact DonorRequest) instead of
      // `donorId` fixes both checks.
      if (existingForCheck.donorId) {
        const alreadyHasDocRequest = await prisma.documentRequest.findFirst({
          where: { donorRequestId: id },
          select: { id: true },
        });

        if (!alreadyHasDocRequest) {
          await this.assertDocumentBillingConfigured(
            existingForCheck.centerId,
          );
        }
      }
    }

    const request = await prisma.$transaction(async (tx) => {
      const existing = await tx.donorRequest.findUniqueOrThrow({
        where: { id },
      });

      // Terminal states are final. Once a request is COMPLETED,
      // REJECTED, or CANCELLED, no further status change is allowed at
      // all (including re-selecting the same terminal value, which is
      // a pointless no-op anyway).
      if (TERMINAL_STATUSES.includes(existing.status as RequestStatusValue)) {
        throw new Error(
          `This request is already ${existing.status} and cannot be updated further.`,
        );
      }

      // A request can never be moved back to REQUESTED once it has
      // left that state. REQUESTED is only ever set at creation.
      if (newStatus === "REQUESTED" && existing.status !== "REQUESTED") {
        throw new Error(
          "This request has already moved past Requested and cannot be reset to it.",
        );
      }

      if (newStatus === "APPROVED") {
        if (!donorId) {
          throw new Error(
            "Please assign a donor before approving this request.",
          );
        }

        const donor = await tx.donor.findUnique({
          where: { id: donorId },
          include: { medicalDetails: true },
        });

        if (!donor) {
          throw new Error("Selected donor was not found.");
        }
        if (donor.status !== "APPROVED") {
          throw new Error("Selected donor is not an approved donor.");
        }
        if (
          existing.bloodGroup &&
          donor.medicalDetails?.bloodGroup !== existing.bloodGroup
        ) {
          throw new Error(
            "Selected donor's blood group does not match this request's requirement.",
          );
        }
      }

      // A request can only move to DOCUMENT_CREATION once it's APPROVED
      // (or is already DOCUMENT_CREATION, a no-op re-save).
      //
      // CHANGED — this guard used to gate the PICKED_UP transition.
      // DOCUMENT_CREATION was inserted into the enum right before
      // PICKED_UP and now takes over this "must come right after
      // APPROVED" rule (and the DocumentRequest auto-creation it leads
      // to below). PICKED_UP itself is handled by the next guard.
      if (
        newStatus === "DOCUMENT_CREATION" &&
        existing.status !== "APPROVED" &&
        existing.status !== "DOCUMENT_CREATION"
      ) {
        throw new Error(
          "A request must be Approved and Accepted before it can move to Document Creation.",
        );
      }

      // A request can only move to PICKED_UP once it's DOCUMENT_CREATION
      // (or is already PICKED_UP, a no-op re-save). Unlike
      // DOCUMENT_CREATION, this transition has no side effects of its
      // own — it just updates DonorRequest.status and writes a
      // RequestHistory row.
      if (
        newStatus === "PICKED_UP" &&
        existing.status !== "DOCUMENT_CREATION" &&
        existing.status !== "PICKED_UP"
      ) {
        throw new Error(
          "A request must go through Document Creation before it can be marked as Picked Up.",
        );
      }

      // Mirrors the validator: cancelling always needs a reason,
      // enforced again here as a defense-in-depth check (in case this
      // service method is ever called from somewhere that skips the
      // zod schema).
      if (newStatus === "CANCELLED" && !remarks?.trim()) {
        throw new Error("Please provide a reason for cancelling this request.");
      }

      await tx.donorRequest.update({
        where: { id },
        data: {
          status: newStatus,
          ...(newStatus === "APPROVED"
            ? { donorId, bankId: approvedBankId }
            : {}),
        },
      });

      await tx.requestHistory.create({
        data: {
          requestId: id,
          oldStatus: existing.status,
          newStatus,
          remarks,
          changedById,
        },
      });

      // Re-fetch with the full include set (donor, sub-agent
      // assignments, the history row we just created with `changedBy`
      // resolved, and the request's current documentRequest charge
      // state) so the response already carries an up-to-date snapshot —
      // the frontend can render the accordion / charge columns
      // immediately after a status change without a second call. Note:
      // for a first-time DOCUMENT_CREATION transition, `documentRequest`
      // will still read null here — it's created just below, AFTER this
      // transaction commits — see the re-fetch further down.
      return tx.donorRequest.findUniqueOrThrow({
        where: { id },
        include: {
          donor: { select: DONOR_SELECT },
          bank: { select: BANK_SELECT },
        bank: { select: BANK_SELECT },
          subAgentAssignments: SUB_AGENT_ASSIGNMENTS_INCLUDE,
          history: HISTORY_INCLUDE,
          documentRequest: { select: DOCUMENT_REQUEST_CHARGE_SELECT },
        },
      });
    });

    // Once a request is marked DOCUMENT_CREATION, the donor's platform
    // document/insurance request needs to actually exist as a
    // DocumentRequest row, because that's the only table the Bills &
    // Invoices pages (Admin + Center) read from. Nothing else in the
    // system creates that row automatically, so DOCUMENT_CREATION has
    // to.
    //
    // CHANGED — this used to run on the PICKED_UP transition. PICKED_UP
    // is now later in the flow and purely informational; DOCUMENT_CREATION
    // is the transition that carries this side effect instead.
    //
    // This runs after the transaction commits. The "no billing
    // configured" case can no longer land here at all — it's already
    // been rejected up-front by assertDocumentBillingConfigured — so a
    // failure this deep in is genuinely unexpected and is logged
    // accordingly, but still deliberately never thrown back out: a
    // DonorRequest that's already correctly at DOCUMENT_CREATION
    // shouldn't be reverted over a downstream logging/DB hiccup.
    //
    // NEW — `responseRequest` starts as the transaction's own result and
    // is only re-fetched below for DOCUMENT_CREATION, since that's the
    // one case where a DocumentRequest may have just been created a
    // moment ago, after the transaction's own re-fetch already ran.
    // Without this, the very first response after moving a request to
    // Document Creation would show Platform/Policy Charge as blank
    // instead of "Pending" until the next full list reload.
    let responseRequest = request;

    if (newStatus === "DOCUMENT_CREATION") {
      await this.ensureDocumentRequestForDocumentCreation(
        request,
        changedById,
        requestId,
      );

      responseRequest = await prisma.donorRequest.findUniqueOrThrow({
        where: { id },
        include: {
          donor: { select: DONOR_SELECT },
          bank: { select: BANK_SELECT },
        bank: { select: BANK_SELECT },
          subAgentAssignments: SUB_AGENT_ASSIGNMENTS_INCLUDE,
          history: HISTORY_INCLUDE,
          documentRequest: { select: DOCUMENT_REQUEST_CHARGE_SELECT },
        },
      });
    }

    await logger.logAudit({
      module: "DONOR_REQUEST",
      event:
        newStatus === "ASSIGNED"
          ? REQUEST_EVENTS.ASSIGN_REQUEST
          : newStatus === "COMPLETED"
            ? REQUEST_EVENTS.COMPLETE_REQUEST
            : newStatus === "CANCELLED" || newStatus === "REJECTED"
              ? REQUEST_EVENTS.CANCEL_REQUEST
              : REQUEST_EVENTS.CREATE_REQUEST,
      message: "Donor Request Status Updated",
      requestId,
      metadata: { requestId: request.id, newStatus, donorId, remarks },
    });

    const statusEvent =
      newStatus === "ASSIGNED"
        ? REQUEST_EVENTS.ASSIGN_REQUEST
        : newStatus === "COMPLETED"
          ? REQUEST_EVENTS.COMPLETE_REQUEST
          : newStatus === "CANCELLED" || newStatus === "REJECTED"
            ? REQUEST_EVENTS.CANCEL_REQUEST
            : REQUEST_EVENTS.CREATE_REQUEST;

    void notificationService.notifyAdmin({
      module: "DONOR_REQUEST",
      event: statusEvent,
      title: "Donor Request Status Updated",
      message: `Donor request (${request.displayCode}) status changed to ${newStatus}.`,
      requestId,
      centerId: request.centerId,
      metadata: {
        requestId: request.id,
        displayCode: request.displayCode,
        newStatus,
        remarks,
      },
    });

    void notificationService.notifyCenter({
      module: "DONOR_REQUEST",
      event: statusEvent,
      title: "Your Donor Request Status Updated",
      message: `Your donor request (${request.displayCode}) status changed to ${newStatus}.`,
      requestId,
      centerId: request.centerId,
      metadata: {
        requestId: request.id,
        displayCode: request.displayCode,
        newStatus,
        remarks,
      },
    });

    return responseRequest;
  }

  /**
   * Creates the (unpaid) DocumentRequest that makes a DOCUMENT_CREATION
   * DonorRequest show up on the Bills & Invoices pages, with a working
   * View button (always available) and Invoice button (enabled the
   * moment donor.requestStatus reads DOCUMENT_CREATION or later — see
   * isRequestPickedUp() in BillsAndInvoices.tsx / CenterBillsAndInvoices.tsx).
   *
   * CHANGED — this used to fire on the PICKED_UP transition (hence the
   * old method name, ensureDocumentRequestForPickup). It now fires on
   * DOCUMENT_CREATION, which was inserted right before PICKED_UP in the
   * RequestStatus enum specifically to carry this responsibility.
   * PICKED_UP itself is now purely informational and has no side
   * effects.
   *
   * Idempotent by design:
   *   - If a DocumentRequest already exists FOR THIS SPECIFIC DonorRequest
   *     (this is a no-op re-save of an already-DOCUMENT_CREATION request),
   *     we do nothing — that existing row already covers the Bills &
   *     Invoices page.
   *
   *     FIXED — this used to check "does this DONOR have any
   *     DocumentRequest at all" (`where: { donorId }`), instead of "does
   *     THIS request have one" (`where: { donorRequestId }`). For a
   *     repeat donor who'd already been through an earlier, unrelated
   *     cycle — even one that was fully paid off — the old check
   *     would find that old row, consider this a no-op, and never create
   *     a new DocumentRequest at all. The new DOCUMENT_CREATION request
   *     would then have no unpaid invoice row on Bills & Invoices
   *     whatsoever. Manual "Request Document" (Aadhaar lookup)
   *     DocumentRequests have no donorRequestId, so they're simply never
   *     matched here and this will still correctly create a fresh one
   *     when a request reaches Document Creation after that.
   *   - `request.centerId` here IS the Center's own id, not a User id —
   *     every other caller of createDocumentRequest in this codebase
   *     (see requestDocument.controller.ts) passes `req.user!.userId`
   *     straight through as centerId for CENTER-role callers, so the
   *     two ids are guaranteed to match for center accounts. Reusing
   *     `request.centerId` here is exactly equivalent.
   *   - `request.displayCode` (the DonorRequest's own "MATRATA-REQ-...
   *     code) is passed through as the DocumentRequest's displayCode too,
   *     so the Request Code shown on Bills & Invoices is the exact same
   *     code Admin already saw on the Donor Requests tab — not a
   *     disconnected-looking auto-generated "MATRATA-DOC-..." code for
   *     a row the user never manually created.
   */
  private async ensureDocumentRequestForDocumentCreation(
    request: {
      id: string;
      displayCode: string;
      centerId: string;
      requestedById: string | null;
      donorId: string | null;
    },
    changedById: string | undefined,
    requestId?: string,
  ) {
    if (!request.donorId) return;

    try {
      // FIXED — scoped to THIS DonorRequest via donorRequestId, not to
      // the donor in general. See the class-doc comment above and the
      // schema.prisma comment on DocumentRequest.donorRequestId for why.
      const existingDocRequest = await prisma.documentRequest.findFirst({
        where: { donorRequestId: request.id },
        select: { id: true },
      });

      if (existingDocRequest) {
        // Already has a document request tied to this exact request
        // (a previous pickup already created it) — nothing more to do,
        // it already shows up in Bills & Invoices.
        return;
      }

      await requestDocumentService.createDocumentRequest(
        request.centerId,
        request.requestedById ?? changedById ?? request.centerId,
        request.donorId,
        requestId,
        request.displayCode,
        request.id,
      );
    } catch (error: any) {
      // The "no BusinessRule configured" case is now caught earlier by
      // assertDocumentBillingConfigured, which rejects the
      // DOCUMENT_CREATION transition itself with a clear message — so
      // if we land here, it's something unexpected (DB hiccup, a race
      // where billing got unconfigured between the check and here,
      // etc). Log it via the app's own audit log (visible to whoever
      // reviews logs in-app), not just server stdout, so it's actually
      // diagnosable — and still don't let it fail the DOCUMENT_CREATION
      // status change itself.
      console.error(
        `[DonorRequest] Could not auto-create document request for donor ${request.donorId} on document creation:`,
        error?.message ?? error,
      );
      await logger.logFailed({
        module: "DONOR_REQUEST",
        event: REQUEST_EVENTS.CREATE_REQUEST,
        message:
          "Auto-create document request on DOCUMENT_CREATION failed unexpectedly",
        requestId,
        metadata: {
          donorId: request.donorId,
          centerId: request.centerId,
          error: error?.message ?? String(error),
        },
      });
    }
  }

  async listSubAgents(state?: string, city?: string) {
    return prisma.user.findMany({
      where: {
        role: "SUB_AGENT",
        isActive: true,
        ...(state ? { state } : {}),
        ...(city ? { city } : {}),
      },
      select: SUB_AGENT_SELECT,
      orderBy: { name: "asc" },
    });
  }

  /**
   * Requests with zero sub-agent assignments and status REQUESTED.
   * Powers the "Un-assigned Requests" tab and the dedicated filter page.
   */
  async getUnassignedRequestsForSubAgentAssignment(
    filters: UnassignedForSubAgentFilters,
  ) {
    const { bloodGroup, state, city } = filters;

    return prisma.donorRequest.findMany({
      where: {
        status: "REQUESTED",
        subAgentAssignments: { none: {} },
        ...(bloodGroup ? { bloodGroup } : {}),
        ...(state || city
          ? {
              center: {
                user: {
                  ...(state ? { state } : {}),
                  ...(city ? { city } : {}),
                },
              },
            }
          : {}),
      },
      include: {
        center: { select: CENTER_SELECT },
        donor: { select: DONOR_SELECT },
        bank: { select: BANK_SELECT },
        subAgentAssignments: SUB_AGENT_ASSIGNMENTS_INCLUDE,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  /**
   * Bulk-assign — every request in requestIds gets assigned to every
   * sub-agent in subAgentIds (full cross-product). E.g. 10 requests ×
   * 4 sub-agents = 40 assignment rows, and each of the 4 sub-agents
   * ends up with all 10 requests. Duplicate pairs (already assigned)
   * are silently skipped rather than erroring, so re-running is safe.
   * This is the only sub-agent assignment path — there is no
   * automatic or single-request assignment anywhere else.
   */
  async bulkAssignSubAgent(
    requestIds: string[],
    subAgentIds: string[],
    changedById: string | undefined,
    requestId?: string,
  ) {
    const uniqueRequestIds = Array.from(new Set(requestIds));
    const uniqueSubAgentIds = Array.from(new Set(subAgentIds));

    const updated = await prisma.$transaction(async (tx) => {
      // Validate every request exists
      const requests = await tx.donorRequest.findMany({
        where: { id: { in: uniqueRequestIds } },
      });
      if (requests.length !== uniqueRequestIds.length) {
        throw new Error("One or more selected requests were not found.");
      }

      // Validate every sub-agent exists and is actually a SUB_AGENT
      const subAgents = await tx.user.findMany({
        where: { id: { in: uniqueSubAgentIds }, role: "SUB_AGENT" },
      });
      if (subAgents.length !== uniqueSubAgentIds.length) {
        throw new Error("One or more selected sub-agents were not found.");
      }
      const subAgentById = new Map(subAgents.map((sa) => [sa.id, sa]));

      // Build the full cross-product of (request, sub-agent) pairs
      const rows = uniqueRequestIds.flatMap((reqId) =>
        uniqueSubAgentIds.map((subAgentId) => ({
          requestId: reqId,
          subAgentId,
          assignedById: changedById,
        })),
      );

      await tx.donorRequestSubAgent.createMany({
        data: rows,
        skipDuplicates: true,
      });

      // One RequestHistory row per request, listing all sub-agents it
      // was just handed to (keeps the audit trail readable instead of
      // N rows per request).
      const subAgentLabel = uniqueSubAgentIds
        .map((id) => {
          const sa = subAgentById.get(id)!;
          return `${sa.name} (${sa.displayCode})`;
        })
        .join(", ");

      for (const req of requests) {
        await tx.requestHistory.create({
          data: {
            requestId: req.id,
            oldStatus: req.status,
            newStatus: req.status,
            remarks: `Assigned to sub-agent${uniqueSubAgentIds.length > 1 ? "s" : ""}: ${subAgentLabel}`,
            changedById,
          },
        });
      }

      return tx.donorRequest.findMany({
        where: { id: { in: uniqueRequestIds } },
        include: {
          center: { select: CENTER_SELECT },
          donor: { select: DONOR_SELECT },
          bank: { select: BANK_SELECT },
        bank: { select: BANK_SELECT },
          subAgentAssignments: SUB_AGENT_ASSIGNMENTS_INCLUDE,
          history: HISTORY_INCLUDE,
        },
      });
    });

    await logger.logAudit({
      module: "DONOR_REQUEST",
      event: REQUEST_EVENTS.ASSIGN_REQUEST,
      message: "Sub-Agents Bulk-Assigned To Requests",
      requestId,
      metadata: {
        requestIds: uniqueRequestIds,
        subAgentIds: uniqueSubAgentIds,
      },
    });

    void notificationService.notifyAdmin({
      module: "DONOR_REQUEST",
      event: REQUEST_EVENTS.ASSIGN_REQUEST,
      title: "Sub-Agents Assigned To Requests",
      message: `${uniqueSubAgentIds.length} sub-agent(s) were assigned to ${uniqueRequestIds.length} request(s).`,
      requestId,
      metadata: {
        requestIds: uniqueRequestIds,
        subAgentIds: uniqueSubAgentIds,
      },
    });

    // A bulk assignment can span multiple centers — notify each center
    // only about ITS OWN requests, once per center.
    const requestsByCenterId = new Map<string, string[]>();
    for (const req of updated) {
      const list = requestsByCenterId.get(req.centerId) ?? [];
      list.push(req.displayCode);
      requestsByCenterId.set(req.centerId, list);
    }

    for (const [centerId, displayCodes] of requestsByCenterId) {
      void notificationService.notifyCenter({
        module: "DONOR_REQUEST",
        event: REQUEST_EVENTS.ASSIGN_REQUEST,
        title: "Sub-Agent Assigned To Your Request(s)",
        message: `A sub-agent was assigned to your request(s): ${displayCodes.join(", ")}.`,
        requestId,
        centerId,
        metadata: { requestDisplayCodes: displayCodes, subAgentIds: uniqueSubAgentIds },
      });
    }

    return updated;
  }
}

export const donorRequestService = new DonorRequestService();