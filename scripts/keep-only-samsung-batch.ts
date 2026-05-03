import { existsSync, readFileSync } from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const KEEP_SLUGS = [
  "samsung-galaxy-s24-ultra",
  "samsung-galaxy-s24-plus",
  "samsung-galaxy-s24",
  "samsung-galaxy-z-fold6",
  "samsung-galaxy-z-flip6",
  "samsung-galaxy-s23-ultra",
  "samsung-galaxy-s23-plus",
  "samsung-galaxy-s23",
  "samsung-galaxy-a55",
  "samsung-galaxy-a35",
  "samsung-galaxy-a15-5g",
] as const;

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;
  const raw = readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx < 1) continue;
    const key = trimmed.slice(0, idx).trim();
    const value = trimmed.slice(idx + 1).trim().replace(/^"|"$/g, "");
    if (!process.env[key]) process.env[key] = value;
  }

  if (process.env.DIRECT_URL && (!process.env.DATABASE_URL || process.env.DATABASE_URL.includes(":6543"))) {
    process.env.DATABASE_URL = process.env.DIRECT_URL.replace(/\s+/g, "");
  }
}

async function run() {
  loadEnvLocal();
  const prisma = new PrismaClient();

  try {
    const deletedDevices = await prisma.device.deleteMany({
      where: {
        slug: { notIn: [...KEEP_SLUGS] },
      },
    });

    const deletedBrands = await prisma.brand.deleteMany({
      where: {
        devices: { none: {} },
      },
    });

    console.log(`Deleted ${deletedDevices.count} devices and ${deletedBrands.count} empty brands. Kept ${KEEP_SLUGS.length} Samsung batch devices.`);
  } finally {
    await prisma.$disconnect();
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});

