// server/app.ts

import express from "express";
import cors from "cors";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

import donorRoutes from "./modules/donor/routes/donor.routes";
import centerRoutes from "./modules/center/routes/center.routes";
import authRoutes from "./modules/auth/routes/auth.routes";
import donorRequestRoutes from "./modules/donorRequest/routes/donorRequest.routes";
import requestDocumentRoutes from "./modules/requestDocument/routes/requestDocument.routes";
import requestDocumentWebhookRoutes from "./modules/requestDocument/routes/requestDocumentWebhook.routes";
import requestDocumentReturnRoutes from "./modules/requestDocument/routes/requestDocumentReturn.routes";
import inhouseMemberRoutes from "./modules/inhouse-member/routes/inhouseMember.routes";
import agentRoutes from "./modules/agent/routes/agent.routes";
import subAgentRoutes from "./modules/sub-agent/routes/subAgent.routes";
import subAgentAccountRoutes from "./modules/sub-agent/routes/subAgentAccount.routes";
import agentSubAgentRoutes from "./modules/inhouse-member/routes/agentSubAgent.routes";
import assignSubAgentRoutes from "./modules/inhouse-member/routes/assignSubAgent.routes";
import subAgentDonorRoutes from "./modules/donor/routes/subagentAddDonor.routes";
import agentSubAgentDonorRoutes from "./modules/donor/routes/agentSubAgentDonor.routes";
import creditLimitRoutes from "./modules/creditLimit/routes/creditLimit.routes";
import policyChargeRoutes from "./modules/policyCharge/routes/policyCharge.routes";
import profileRoutes from "./modules/profile/routes/profile.routes";
import bankRoutes from "./modules/bank/routes/bank.routes";

import { requestId } from "./middleware/requestId";
import { requestLogger } from "./shared/logger/middleware/requestLogger";
import { notFound } from "./middleware/notFound";
import { errorHandler } from "./middleware/errorHandler";

const app = express();

/*
|--------------------------------------------------------------------------
| CORS
|--------------------------------------------------------------------------
*/

app.use(cors());

/*
|--------------------------------------------------------------------------
| Cashfree Webhook
|--------------------------------------------------------------------------
|
| IMPORTANT:
| This route MUST stay before express.json().
|
| Cashfree signature verification requires the exact raw request body.
|
|--------------------------------------------------------------------------
*/

app.use(
  "/api/request-documents/webhook/cashfree",
  express.raw({ type: "application/json" }),
  requestDocumentWebhookRoutes,
);

/*
|--------------------------------------------------------------------------
| JSON Parser
|--------------------------------------------------------------------------
*/

app.use(express.json());

/*
|--------------------------------------------------------------------------
| Global Request Middleware
|--------------------------------------------------------------------------
*/

app.use(requestId);
app.use(requestLogger);

/*
|--------------------------------------------------------------------------
| Health Check
|--------------------------------------------------------------------------
*/

app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    message: "Matrata API Running",
  });
});

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
*/

app.use("/api/auth", authRoutes);

app.use("/api/donors", donorRoutes);

app.use("/api/centers", centerRoutes);

app.use("/api/profile", profileRoutes);

// NEW — Sub-Admin / Bank management (ADMIN only, no bank login).
app.use("/api/banks", bankRoutes);

app.use(
  "/api/donor-requests",
  donorRequestRoutes,
);

app.use("/api/subagent-donors", subAgentDonorRoutes);
app.use("/api/agent/subagent-donors", agentSubAgentDonorRoutes);
app.use("/api/credit-limit", creditLimitRoutes);

app.use("/api/policy-charges", policyChargeRoutes);

/*
|--------------------------------------------------------------------------
| Cashfree Return Route
|--------------------------------------------------------------------------
|
| Public return route MUST stay before authenticated
| requestDocumentRoutes.
|
|--------------------------------------------------------------------------
*/

app.use(
  "/api/request-documents",
  requestDocumentReturnRoutes,
);

app.use(
  "/api/request-documents",
  requestDocumentRoutes,
);

app.use(
  "/api/agents",
  agentRoutes,
);

app.use(
  "/api/sub-agents",
  subAgentRoutes,
);

app.use(
  "/api/sub-agent-account",
  subAgentAccountRoutes,
);

// IMPORTANT — this MUST be registered before the generic
// "/api/inhouse-members" mount below. inhouseMemberRoutes has a
// catch-all GET/PUT "/:id" route; if the generic router were mounted
// first, a request to "/api/inhouse-members/assign-sub-agents" would
// match THAT router first and get swallowed by ":id" (treating
// "assign-sub-agents" as a member id) before ever reaching this more
// specific router.
app.use(
  "/api/inhouse-members/assign-sub-agents",
  assignSubAgentRoutes,
);

app.use(
  "/api/inhouse-members",
  inhouseMemberRoutes,
);

app.use("/api/agent/sub-agents", agentSubAgentRoutes);

/*
|--------------------------------------------------------------------------
| React Production Build
|--------------------------------------------------------------------------
*/

const __filename = fileURLToPath(
  import.meta.url,
);

const __dirname = path.dirname(
  __filename,
);

/*
|--------------------------------------------------------------------------
| React dist candidates
|--------------------------------------------------------------------------
|
| Different environments may execute the server from different locations.
|
| Local:
|
| project/server/app.ts
| project/dist/index.html
|
| Production bundled:
|
| project/build/server.js
| project/dist/index.html
|
|--------------------------------------------------------------------------
*/

const distCandidates = [
  path.resolve(
    process.cwd(),
    "dist",
  ),

  path.resolve(
    __dirname,
    "..",
    "dist",
  ),

  path.resolve(
    __dirname,
    "..",
    "..",
    "dist",
  ),
];

const uniqueDistCandidates = [
  ...new Set(distCandidates),
];

/*
|--------------------------------------------------------------------------
| Resolve React dist
|--------------------------------------------------------------------------
*/

function resolveReactDist():
  | {
      distPath: string;
      indexHtmlPath: string;
    }
  | null {
  for (
    const candidate
    of uniqueDistCandidates
  ) {
    const indexHtmlPath =
      path.join(
        candidate,
        "index.html",
      );

    if (
      fs.existsSync(indexHtmlPath)
    ) {
      return {
        distPath: candidate,
        indexHtmlPath,
      };
    }
  }

  return null;
}

/*
|--------------------------------------------------------------------------
| Startup Diagnostics
|--------------------------------------------------------------------------
*/

console.log(
  "📦 React dist candidates:",
);

for (
  const candidate
  of uniqueDistCandidates
) {
  const indexHtmlPath =
    path.join(
      candidate,
      "index.html",
    );

  console.log(
    `${
      fs.existsSync(indexHtmlPath)
        ? "✅"
        : "❌"
    } ${candidate}`,
  );
}

/*
|--------------------------------------------------------------------------
| Load React index.html
|--------------------------------------------------------------------------
|
| IMPORTANT:
|
| We intentionally read index.html ourselves rather than using
| res.sendFile() for the SPA fallback.
|
| The production hosting runtime currently throws NotFoundError from
| Express/send when sendFile() is used for direct React routes such as:
|
| /dashboard
|
| Reading the file through fs removes that dependency from the SPA
| fallback.
|
|--------------------------------------------------------------------------
*/

const reactBuild =
  resolveReactDist();

let reactIndexHtml:
  | string
  | null = null;

if (reactBuild) {
  try {
    reactIndexHtml =
      fs.readFileSync(
        reactBuild.indexHtmlPath,
        "utf8",
      );

    console.log(
      "✅ Serving React from:",
      reactBuild.distPath,
    );

    console.log(
      "✅ React index.html loaded:",
      reactBuild.indexHtmlPath,
    );
  } catch (error) {
    console.error(
      "❌ React index.html exists but could not be read:",
      reactBuild.indexHtmlPath,
      error,
    );
  }
} else {
  console.error(
    "❌ React dist/index.html could not be found.",
  );
}

/*
|--------------------------------------------------------------------------
| React Static Assets
|--------------------------------------------------------------------------
|
| JS / CSS / images / fonts continue to use express.static().
|
|--------------------------------------------------------------------------
*/

if (reactBuild) {
  app.use(
  express.static(
    reactBuild.distPath,
  ),
);
}

/*
|--------------------------------------------------------------------------
| React SPA Fallback
|--------------------------------------------------------------------------
|
| API:
|
| /api/... -> backend
|
| React:
|
| /dashboard
| /donors
| /centers
| /profile
|
| -> same index.html
|
|--------------------------------------------------------------------------
*/

app.get(
  /^(?!\/api(?:\/|$)).*/,
  (req, res, next) => {
    /*
     * Normally index.html is loaded once during startup.
     */
    if (reactIndexHtml) {
      res
        .status(200)
        .type("html")
        .send(reactIndexHtml);

      return;
    }

    /*
     * Fallback recovery:
     *
     * In case deployment placed dist after the Node process started,
     * try resolving and reading index.html again.
     */
    const currentBuild =
      resolveReactDist();

    if (!currentBuild) {
      console.error(
        "❌ SPA fallback hit but React build is unavailable:",
        req.originalUrl,
      );

      next();
      return;
    }

    try {
      const html =
        fs.readFileSync(
          currentBuild.indexHtmlPath,
          "utf8",
        );

      /*
       * Cache successful recovery for future requests.
       */
      reactIndexHtml = html;

      res
        .status(200)
        .type("html")
        .send(html);

      return;
    } catch (error) {
      console.error(
        "❌ Failed to read React index.html:",
        {
          requestUrl:
            req.originalUrl,

          indexHtmlPath:
            currentBuild.indexHtmlPath,

          error:
            error instanceof Error
              ? error.message
              : String(error),
        },
      );

      next(error);
    }
  },
);

/*
|--------------------------------------------------------------------------
| 404 Handler
|--------------------------------------------------------------------------
|
| MUST remain after:
|
| API routes
| static frontend
| React fallback
|
|--------------------------------------------------------------------------
*/

app.use(notFound);

/*
|--------------------------------------------------------------------------
| Global Error Handler
|--------------------------------------------------------------------------
*/

app.use(errorHandler);

export default app;