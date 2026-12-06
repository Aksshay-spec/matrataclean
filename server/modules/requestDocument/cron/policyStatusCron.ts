//server/modules/requestDocument/cron/policyStatusCron.ts
//
// SafeTree (API 3 / get_policy_info) has no webhook — the donor pays the
// premium on SafeTree's own page, completely outside our app, so the only
// way we find out payment/issuance happened is by asking. This cron job
// polls every open proposal on a fixed interval and updates our DB when
// SafeTree reports a change (and flips the request to COMPLETED once both
// the health and life policies are "Issued").
//
// Wire this up once in your app's entrypoint (e.g. server/index.ts):
//   import "./modules/requestDocument/cron/policyStatusCron";
//
// Requires the `node-cron` package: npm install node-cron @types/node-cron

import cron from "node-cron";
import { requestDocumentService } from "../services/requestDocument.service";
import { logger } from "../../../shared/logger/logger";

const CRON_SCHEDULE = process.env.SAFETREE_STATUS_CRON || "*/15 * * * *"; // every 15 minutes

async function runPolicyStatusSweep() {
  const pending = await requestDocumentService.getRequestsAwaitingSafeTreeIssuance();

  if (pending.length === 0) return;

  console.log(
    `[safetree-cron] Checking policy status for ${pending.length} request(s)...`,
  );

  for (const req of pending) {
    try {
      await requestDocumentService.refreshSafetreePolicyStatus(req.id);
    } catch (error: any) {
      // One failing request shouldn't stop the sweep for the rest.
      await logger.logAudit({
        module: "REQUEST_DOCUMENT",
        event: "SAFETREE_STATUS_CRON_ERROR",
        message: `Failed to refresh SafeTree status for ${req.displayCode}`,
        metadata: { documentRequestId: req.id, error: error.message },
      });
      console.error(
        `[safetree-cron] Failed for ${req.displayCode}:`,
        error.message,
      );
    }
  }
}

cron.schedule(CRON_SCHEDULE, () => {
  runPolicyStatusSweep().catch((error) => {
    console.error("[safetree-cron] Sweep crashed:", error);
  });
});

console.log(
  `[safetree-cron] SafeTree policy status cron scheduled: "${CRON_SCHEDULE}"`,
);

// Exported for manual triggering (e.g. an admin "refresh all" button, or tests).
export { runPolicyStatusSweep };