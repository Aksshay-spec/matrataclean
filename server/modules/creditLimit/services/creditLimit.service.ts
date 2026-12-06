//server/modules/creditLimit/services/creditLimit.service.ts
import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { CREDIT_LIMIT_EVENTS } from "../../../shared/logger/events/creditLimit.events";
import type { CreditLimitStatus } from "../types/creditLimit.types";

class CreditLimitService {
  /**
   * A center's `creditLimit` (set on its BusinessRule) is the maximum
   * number of donors the center can have "in flight" with an unpaid
   * document charge at the same time. We treat every DocumentRequest
   * still sitting in PENDING status (i.e. the platform charge hasn't
   * been paid yet) as one unit against that limit.
   *
   * If the center has no creditLimit configured, it's treated as
   * unlimited and limitReached is always false.
   */
  async getStatus(
    centerId: string,
    requestId?: string,
  ): Promise<CreditLimitStatus> {
    const businessRule = await prisma.businessRule.findUnique({
      where: { centerId },
      select: { creditLimit: true, agreedPriceIncludesPolicy: true },
    });

    const creditLimit = businessRule?.creditLimit
      ? Number(businessRule.creditLimit)
      : null;

    const pendingCount = await prisma.documentRequest.count({
      where: {
        centerId,
        status: "PENDING",
      },
    });

    const limitReached =
      creditLimit !== null && creditLimit > 0 && pendingCount >= creditLimit;

    // FIXED — "Available Credit Limit" must only be reduced by
    // requests that actually *used* a credit slot (paidUsingCredit)
    // and are still unresolved, NOT by every unpaid/PENDING request
    // in general. Previously this reused `pendingCount`, which counts
    // every unpaid document request — including the very one the
    // center is currently deciding on — so a center with e.g. a
    // creditLimit of 2 and only 1 credit actually used would
    // incorrectly show 0 available and get the "Use Credit Limit"
    // button disabled instead of the 1 it genuinely has left.
    const usedCreditCount = await prisma.documentRequest.count({
      where: {
        centerId,
        paidUsingCredit: true,
        status: "PENDING",
      },
    });

    // `null` (unlimited) mirrors creditLimit itself; otherwise floored
    // at 0 so a center that's somehow over its limit never sees a
    // negative number.
    const availableCreditLimit =
      creditLimit === null
        ? null
        : Math.max(creditLimit - usedCreditCount, 0);

    const message = limitReached
      ? `You've reached your credit limit of ${creditLimit} pending donor payment${
          creditLimit === 1 ? "" : "s"
        }. Please clear your pending payments before submitting a new donor or document request.`
      : null;

    if (limitReached) {
      await logger.logSuccess({
        module: "CREDIT_LIMIT",
        event: CREDIT_LIMIT_EVENTS.LIMIT_REACHED,
        message: "Center reached its credit limit",
        requestId,
        metadata: { centerId, creditLimit, pendingCount },
      });
    }

    return {
      creditLimit,
      pendingCount,
      limitReached,
      message,
      availableCreditLimit,
      agreedPriceIncludesPolicy:
        businessRule?.agreedPriceIncludesPolicy ?? false,
    };
  }
}

export const creditLimitService = new CreditLimitService();