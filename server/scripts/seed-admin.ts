//server/scripts/seed-admin.ts
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import { prisma } from "../config/db";

// ── Configure your admin here ──────────────────────────────────────────────
const ADMIN_NAME = "Super Admin";
const ADMIN_EMAIL = "dev@matrata.in";
const ADMIN_PASSWORD = "Admin@123"; // Change this before running
// ───────────────────────────────────────────────────────────────────────────

function generateDisplayCode(id: string, prefix: string): string {
  const short = id.replace(/-/g, "").slice(0, 8).toUpperCase();
  return `${prefix}-${short}`;
}

async function main() {
  console.log("🌱 Seeding admin user...\n");

  const existing = await prisma.user.findUnique({
    where: { email: ADMIN_EMAIL },
  });

  if (existing) {
    console.log(`⚠️  Admin with email "${ADMIN_EMAIL}" already exists.`);
    console.log(`   ID          : ${existing.id}`);
    console.log(`   DisplayCode : ${existing.displayCode}`);
    console.log(`   Role        : ${existing.role}`);
    console.log("\nNo changes made.");
    return;
  }

  const id = randomUUID();
  const displayCode = generateDisplayCode(id, "USR");
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);

  const admin = await prisma.user.create({
    data: {
      id,
      displayCode,
      name: ADMIN_NAME,
      email: ADMIN_EMAIL,
      passwordHash,
      role: "ADMIN",
      isActive: true,
    },
  });

  console.log("✅ Admin user created successfully!\n");
  console.log(`   Name        : ${admin.name}`);
  console.log(`   Email       : ${admin.email}`);
  console.log(`   DisplayCode : ${admin.displayCode}`);
  console.log(`   Role        : ${admin.role}`);
  console.log(`   ID          : ${admin.id}`);
  console.log("\n🔑 Login with:");
  console.log(`   Email    : ${ADMIN_EMAIL}`);
  console.log(`   Password : ${ADMIN_PASSWORD}`);
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
