import { existsSync, readFileSync } from "fs";
import path from "path";
import { Prisma, PrismaClient } from "@prisma/client";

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

type ParsedRow = {
  slugBase: string;
  gsmaId: string;
  catalogName?: string;
  specPageName?: string;
  fullSpecs: Prisma.JsonValue | null;
};

async function main() {
  loadEnvLocal();
  if (process.argv.includes("--direct-url") && process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;

  const parsedPath = path.resolve(process.cwd(), ".cache", "gsmarena", "xiaomi", "xiaomi-parsed-specs.json");
  const parsed = JSON.parse(readFileSync(parsedPath, "utf8")) as { parsed: ParsedRow[] };
  const row = parsed.parsed.find((item) => item.slugBase === "xiaomi-redmi-a7-pro-4g" && item.gsmaId === "14463");
  if (!row) throw new Error("Parsed Xiaomi Redmi A7 Pro 4G row not found");

  const prisma = new PrismaClient();
  await prisma.device.update({
    where: { slug: "xiaomi-redmi-a7-pro-4g-14463" },
    data: {
      name: row.catalogName || "Redmi A7 Pro 4G",
      fullSpecs: (row.fullSpecs ?? Prisma.JsonNull) as Prisma.InputJsonValue | Prisma.JsonNull,
      metaTitle: `${row.specPageName || "Xiaomi Redmi A7 Pro 4G"} specifications and review | ilovegadgethub`,
      metaDescription: `${row.specPageName || "Xiaomi Redmi A7 Pro 4G"} complete specifications, key features, and comparisons on ilovegadgethub.`,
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
