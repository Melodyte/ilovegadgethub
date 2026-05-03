import { PrismaClient } from "@prisma/client";
import { loadEnvLocal, parseStringArg } from "./spec-pipeline-utils";

function normalizeImageList(existing: string[], mainImage: string): string[] {
  const list = [mainImage, ...existing.filter((value) => value !== mainImage)];
  return Array.from(new Set(list));
}

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;

  const args = process.argv.slice(2);
  const brand = parseStringArg(args, "brand", "");
  const name = parseStringArg(args, "name", "");
  const image = parseStringArg(args, "image", "");

  if (!brand || !name || !image) {
    throw new Error("Usage: tsx scripts/set-device-image-by-name.ts --brand=vivo --name=Y600 Pro --image=/images/path.png");
  }

  const prisma = new PrismaClient();
  const devices = await prisma.device.findMany({
    where: {
      brand: { slug: brand.toLowerCase() },
      OR: [
        { name: { contains: name, mode: "insensitive" } },
        { slug: { contains: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), mode: "insensitive" } },
      ],
    },
    select: { id: true, slug: true, name: true, images: true, mainImage: true },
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
        devices: devices.map((device) => ({
          id: device.id,
          slug: device.slug,
          name: device.name,
          previousMainImage: device.mainImage,
        })),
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
