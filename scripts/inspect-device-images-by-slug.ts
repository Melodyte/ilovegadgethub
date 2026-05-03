import { PrismaClient } from "@prisma/client";
import { loadEnvLocal, parseListArg } from "./spec-pipeline-utils";

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;

  const args = process.argv.slice(2);
  const slugs = parseListArg(args, "slugs");
  if (slugs.length === 0) {
    throw new Error("Usage: tsx scripts/inspect-device-images-by-slug.ts --slugs=slug-a,slug-b");
  }

  const prisma = new PrismaClient();
  const devices = await prisma.device.findMany({
    where: { slug: { in: slugs } },
    select: { id: true, slug: true, name: true, mainImage: true, images: true },
    orderBy: { name: "asc" },
  });

  console.log(JSON.stringify(devices, null, 2));
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
