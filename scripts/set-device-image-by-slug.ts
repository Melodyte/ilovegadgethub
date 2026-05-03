import { PrismaClient } from "@prisma/client";
import { loadEnvLocal, parseListArg, parseStringArg } from "./spec-pipeline-utils";

function normalizeImageList(existing: string[], mainImage: string): string[] {
  const list = [mainImage, ...existing.filter((value) => value !== mainImage)];
  return Array.from(new Set(list));
}

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;

  const args = process.argv.slice(2);
  const slugs = parseListArg(args, "slugs");
  const image = parseStringArg(args, "image", "");

  if (slugs.length === 0 || !image) {
    throw new Error("Usage: tsx scripts/set-device-image-by-slug.ts --slugs=slug-a,slug-b --image=/images/path.png");
  }

  const prisma = new PrismaClient();
  const devices = await prisma.device.findMany({
    where: { slug: { in: slugs } },
    select: { id: true, slug: true, images: true, mainImage: true },
  });

  for (const device of devices) {
    await prisma.device.update({
      where: { id: device.id },
      data: {
        mainImage: image,
        images: normalizeImageList(device.images, image),
      },
    });
  }

  console.log(
    JSON.stringify(
      {
        updated: devices.length,
        slugs: devices.map((device) => device.slug),
        image,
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
