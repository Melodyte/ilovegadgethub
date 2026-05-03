import { existsSync, readFileSync } from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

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
    const dummyDevices = await prisma.device.findMany({
      where: {
        OR: [
          { slug: { contains: "-dummy-" } },
          { brand: { description: { contains: "approved API source" } } },
        ],
      },
      select: { id: true, brandId: true },
    });

    const deviceIds = dummyDevices.map((device) => device.id);
    const candidateBrandIds = Array.from(new Set(dummyDevices.map((device) => device.brandId)));

    const deletedDevices = deviceIds.length
      ? await prisma.device.deleteMany({
          where: { id: { in: deviceIds } },
        })
      : { count: 0 };

    const deletedBrands = candidateBrandIds.length
      ? await prisma.brand.deleteMany({
          where: {
            id: { in: candidateBrandIds },
            devices: { none: {} },
          },
        })
      : { count: 0 };

    console.log(`Deleted ${deletedDevices.count} API-imported devices and ${deletedBrands.count} empty API-imported brands.`);
  } finally {
    await prisma.$disconnect();
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});

