// server/config/db.ts
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

import { env } from "./env";

// Keep the pool small and deliberate. On Supabase's free-tier Session
// Pooler, connection slots are limited and shared with everything else
// hitting the same pooler — a small `max` avoids ever contending for them,
// and a short `connectionTimeoutMillis` means a bad connection fails fast
// instead of hanging the request.
const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});

// NEW — a pg Pool emits "error" when an IDLE connection is dropped by the
// database / pooler (very common with Supabase). With no listener Node
// treats it as an uncaught exception and the whole server exits, which the
// host then shows as 503 / 504. Log it and carry on — the pool opens a
// fresh connection on the next query.
pool.on("error", (err) => {
  console.error("[db] idle pool connection error (ignored):", err.message);
});

const adapter = new PrismaPg(pool);

declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
}

// IMPORTANT: full query logging was previously unconditional (ran in
// production too). Every query got serialized and printed to stdout on
// every request — real overhead on a process that's already cold-starting
// on Hostinger. Now it only logs queries in development; production only
// logs errors/warnings, which is what you actually want to monitor.
export const prisma =
  global.prisma ??
  new PrismaClient({
    adapter,
    log:
      env.NODE_ENV === "production"
        ? [{ emit: "stdout", level: "error" }, { emit: "stdout", level: "warn" }]
        : [
            { emit: "stdout", level: "query" },
            { emit: "stdout", level: "error" },
            { emit: "stdout", level: "warn" },
            { emit: "stdout", level: "info" },
          ],
  });

// ─────────────────────────────────────────────────────────────────────────
// NEW — non-blocking, self-retrying `$connect()`
//
// server.ts does `await prisma.$connect()` BEFORE it starts listening, and
// calls process.exit(1) if that throws. So if the database is slow, paused
// or unreachable at boot, the port never opens and the host answers
// 503 / 504 for every page (even the static site and favicon), while the
// process keeps restarting.
//
// server.ts is intentionally left untouched, so the fix lives here:
// `$connect()` now returns immediately and the real connection is made in
// the background, retrying with a growing delay until it succeeds. The
// server therefore always starts listening. Every failed attempt and the
// eventual success are printed with the "[db]" prefix — search the
// application log for "[db]" to see the real database status.
//
// (server.ts will still print its own "Database Connected" line right
//  away; trust the "[db] ... connected" line for the real status.)
//
// Queries themselves are unaffected: Prisma + the pg adapter open pooled
// connections on demand, so once the database is reachable they just work.
// ─────────────────────────────────────────────────────────────────────────
const realConnect = prisma.$connect.bind(prisma);
let backgroundConnect: Promise<void> | null = null;

async function connectInBackground(): Promise<void> {
  let attempt = 0;
  for (;;) {
    attempt += 1;
    try {
      await realConnect();
      console.log(`[db] connected to the database (attempt ${attempt}).`);
      return;
    } catch (err) {
      const delayMs = Math.min(30_000, attempt * 3_000);
      console.error(
        `[db] connection FAILED (attempt ${attempt}) — retrying in ${delayMs / 1000}s:`,
        err instanceof Error ? err.message : err,
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

(prisma as any).$connect = async (): Promise<void> => {
  if (!backgroundConnect) {
    backgroundConnect = connectInBackground();
  }
  // Do NOT await it — return so server.ts can start listening.
};

if (env.NODE_ENV !== "production") {
  global.prisma = prisma;
}