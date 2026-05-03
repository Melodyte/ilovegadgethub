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
}

async function main() {
  loadEnvLocal();
  if (process.argv.includes("--direct-url") && process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;

  const prisma = new PrismaClient();
  const existing = await prisma.device.findUnique({
    where: { slug: "xiaomi-redmi-a7-pro" },
    select: { id: true },
  });
  if (!existing) {
    console.log(JSON.stringify({ updated: false, reason: "source_slug_missing" }, null, 2));
    await prisma.$disconnect();
    return;
  }

  const target = await prisma.device.findUnique({
    where: { slug: "xiaomi-redmi-a7-pro-4g-14463" },
    select: { id: true },
  });
  if (target) {
    console.log(JSON.stringify({ updated: false, reason: "target_slug_exists" }, null, 2));
    await prisma.$disconnect();
    return;
  }

  await prisma.device.update({
    where: { id: existing.id },
    data: {
      slug: "xiaomi-redmi-a7-pro-4g-14463",
      updatedAt: new Date(),
    },
  });

  await prisma.$disconnect();
  console.log(JSON.stringify({ updated: true, slug: "xiaomi-redmi-a7-pro-4g-14463" }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
