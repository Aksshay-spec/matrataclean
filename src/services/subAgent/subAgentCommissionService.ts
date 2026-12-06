//src/services/subAgent/subAgentCommissionService.ts
import { api } from "@/lib/api";
import { donorService, type Donor } from "./subAgentAddDonorService";

export type CommissionSummary = {
  commissionPerDonor: number;
  totalDonors: number;
  approvedDonors: number;
  totalCommission: number;
};

const EMPTY_SUMMARY: CommissionSummary = {
  commissionPerDonor: 0,
  totalDonors: 0,
  approvedDonors: 0,
  totalCommission: 0,
};

function isWithinRange(
  dateStr: string | null | undefined,
  from?: string,
  to?: string,
): boolean {
  if (!from && !to) return true;
  if (!dateStr) return false;

  const time = new Date(dateStr).getTime();
  if (Number.isNaN(time)) return false;

  if (from && time < new Date(from).getTime()) return false;

  if (to) {
    const end = new Date(to);
    end.setHours(23, 59, 59, 999);
    if (time > end.getTime()) return false;
  }

  return true;
}

// Date used to place a donor inside a range filter. There's no dedicated
// "approvedAt" timestamp exposed by the API yet, so this falls back through
// recruitmentDate -> createdAt. Swap in a real approval timestamp (e.g.
// from DonorStatusHistory) once one is exposed via the API.
function donorReferenceDate(donor: Donor): string | null | undefined {
  return donor.recruitmentDate ?? donor.createdAt ?? null;
}

async function getMyCommissionRate(): Promise<number> {
  try {
    const response = await api.get("/sub-agent-account/commission-rate");
    const rate = response.data?.data?.commissionPerDonor;
    return rate ? Number(rate) : 0;
  } catch (error) {
    // Don't let a rate-fetch failure take down the whole dashboard —
    // fall back to 0 and let the donor counts still render.
    console.error("Failed to load commission rate:", error);
    return 0;
  }
}

/**
 * Single source of truth for both the Dashboard and the Commission page:
 * - Pulls this sub-agent's own donors (createdByRole = SUB_AGENT, via
 *   /donors/created-by-me under the hood).
 * - Pulls this sub-agent's commissionPerDonor rate.
 * - Filters everything to the given date range (inclusive).
 * - Commission is only counted for donors whose status is APPROVED.
 *
 * Never throws — on failure it resolves with an empty summary so callers
 * don't need try/catch just to avoid a blank/crashed page.
 */
async function getCommissionOverview(
  from?: string,
  to?: string,
): Promise<{ summary: CommissionSummary; approvedDonors: Donor[] }> {
  try {
    const [donors, commissionPerDonor] = await Promise.all([
      donorService.list(),
      getMyCommissionRate(),
    ]);

    const donorsInRange = donors.filter((d) =>
      isWithinRange(donorReferenceDate(d), from, to),
    );
    const approvedDonors = donorsInRange.filter(
      (d) => d.status === "APPROVED",
    );

    return {
      summary: {
        commissionPerDonor,
        totalDonors: donorsInRange.length,
        approvedDonors: approvedDonors.length,
        totalCommission: approvedDonors.length * commissionPerDonor,
      },
      approvedDonors,
    };
  } catch (error) {
    console.error("Failed to load commission overview:", error);
    return { summary: EMPTY_SUMMARY, approvedDonors: [] };
  }
}

export const subAgentCommissionService = {
  getMyCommissionRate,
  getCommissionOverview,
};