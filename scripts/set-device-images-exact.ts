import { PrismaClient } from "@prisma/client";
import { readFileSync } from "fs";
import path from "path";
import { loadEnvLocal, parseStringArg } from "./spec-pipeline-utils";

type UpdateRow = {
  slug: string;
  mainImage: string;
  images: string[];
};

function parseUpdatesArg(): UpdateRow[] {
  const args = process.argv.slice(2);
  const updatesFile = parseStringArg(args, "updates-file", "");
  if (updatesFile) {
    const raw = readFileSync(path.resolve(process.cwd(), updatesFile), "utf8");
    const parsed = JSON.parse(raw) as UpdateRow[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error("Expected a non-empty JSON array in --updates-file");
    }
    return parsed;
  }

  const prefix = "--updates=";
  const raw = args.find((arg) => arg.startsWith(prefix))?.slice(prefix.length);
  if (!raw) {
    throw new Error("Usage: tsx scripts/set-device-images-exact.ts --updates='[{\"slug\":\"...\",\"mainImage\":\"...\",\"images\":[...]}]'");
  }
  const parsed = JSON.parse(raw) as UpdateRow[];
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("Expected a non-empty JSON array for --updates");
  }
  return parsed;
}

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;

  const updates = parseUpdatesArg();
  const prisma = new PrismaClient();

  for (const update of updates) {
    await prisma.device.update({
      where: { slug: update.slug },
      data: {
        mainImage: update.mainImage,
        images: Array.from(new Set(update.images)),
      },
    });
  }

  const rows = await prisma.device.findMany({
    where: { slug: { in: updates.map((update) => update.slug) } },
    select: { name: true, slug: true, mainImage: true, images: true },
    orderBy: { name: "asc" },
  });

  console.log(JSON.stringify(rows, null, 2));
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
