import { PrismaClient } from "@prisma/client";
import { loadEnvLocal, parseListArg } from "./spec-pipeline-utils";

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;

  const slugs = parseListArg(process.argv.slice(2), "slugs");
  if (slugs.length === 0) {
    throw new Error("Usage: tsx scripts/delete-device-by-slug.ts --slugs=slug-a,slug-b");
  }

  const prisma = new PrismaClient();
  const devices = await prisma.device.findMany({
    where: { slug: { in: slugs } },
    select: { id: true, name: true, slug: true },
  });

  for (const device of devices) {
    await prisma.device.delete({ where: { id: device.id } });
  }

  console.log(
    JSON.stringify(
      {
        requested: slugs,
        deleted: devices.length,
        devices,
      },
      null,
      2,
    ),
  );

  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
