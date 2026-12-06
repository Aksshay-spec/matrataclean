//server/modules/policyCharge/cron/policyChargeStatusCron.ts
//
// SafeTree (API 3 / get_policy_info) has no webhook — the donor pays the
// premium on SafeTree's own page, completely outside our app, so the only
// way the admin Policy Payments feature finds out payment/issuance
// happened is by asking. This cron polls every open policy-charge
// proposal on a fixed interval and updates our DB when SafeTree reports
// a change, marking the request's policy charge PAID once both the
// health and life policies come back "Issued".
//
// This is a separate cron job from
// server/modules/requestDocument/cron/policyStatusCron.ts (the
// platform/center SafeTree issuance flow) — it only ever touches the
// policyCharge* columns via policyChargeService, never `status` or the
// existing healthPolicy*/lifePolicy*/safetree* columns that job owns.
//
// Wire this up once in your app's entrypoint (e.g. server/server.ts):
//   import "./modules/policyCharge/cron/policyChargeStatusCron";
//
// Requires the `node-cron` package (already a dependency for the
// existing SafeTree cron).

import cron from "node-cron";
import { policyChargeService } from "../services/policyCharge.service";
import { logger } from "../../../shared/logger/logger";

const CRON_SCHEDULE = process.env.SAFETREE_STATUS_CRON || "*/15 * * * *"; // every 15 minutes

async function runPolicyChargeStatusSweep() {
  const pending = await policyChargeService.getRequestsAwaitingPolicyChargeStatus();

  if (pending.length === 0) return;

  console.log(
    `[policy-charge-cron] Checking policy charge status for ${pending.length} request(s)...`,
  );

  for (const req of pending) {
    try {
      await policyChargeService.refreshPolicyChargeStatus(req.id);
    } catch (error: any) {
      // One failing request shouldn't stop the sweep for the rest.
      await logger.logAudit({
        module: "POLICY_CHARGE",
        event: "POLICY_CHARGE_STATUS_CRON_ERROR",
        message: `Failed to refresh policy charge status for ${req.displayCode}`,
        metadata: { documentRequestId: req.id, error: error.message },
      });
      console.error(
        `[policy-charge-cron] Failed for ${req.displayCode}:`,
        error.message,
      );
    }
  }
}

cron.schedule(CRON_SCHEDULE, () => {
  runPolicyChargeStatusSweep().catch((error) => {
    console.error("[policy-charge-cron] Sweep crashed:", error);
  });
});

console.log(
  `[policy-charge-cron] Policy charge status cron scheduled: "${CRON_SCHEDULE}"`,
);

// Exported for manual triggering (e.g. an admin "refresh all" button, or tests).
export { runPolicyChargeStatusSweep };