import { Category, PrismaClient } from "@prisma/client";
import { detectCategoryFromDeviceName, loadEnvLocal } from "./spec-pipeline-utils";

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;

  const prisma = new PrismaClient();

  const devices = await prisma.device.findMany({
    where: { category: Category.SMARTPHONE },
    select: {
      id: true,
      name: true,
      slug: true,
      category: true,
      brand: { select: { slug: true } },
    },
  });

  const updates = devices
    .map((device) => ({
      ...device,
      nextCategory: detectCategoryFromDeviceName(device.name),
    }))
    .filter((device) => device.nextCategory !== Category.SMARTPHONE);

  for (const device of updates) {
    await prisma.device.update({
      where: { id: device.id },
      data: { category: Category[device.nextCategory] },
    });
  }

  console.log(
    JSON.stringify(
      {
        scanned: devices.length,
        updated: updates.length,
        sample: updates.slice(0, 120).map((device) => ({
          brand: device.brand.slug,
          slug: device.slug,
          name: device.name,
          from: device.category,
          to: device.nextCategory,
        })),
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
