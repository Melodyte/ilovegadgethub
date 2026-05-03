import { PrismaClient } from "@prisma/client";
import { loadEnvLocal } from "./spec-pipeline-utils";

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;
  const prisma = new PrismaClient();
  const rows = await prisma.deviceKeyFacts.findMany({
    where: { device: { brand: { slug: "samsung" } } },
    orderBy: [{ updatedAt: "desc" }],
    take: 10,
    select: {
      id: true,
      deviceId: true,
      modelName: true,
      announcedDate: true,
      status: true,
      chipset: true,
      updatedAt: true,
      parserVersion: true,
    },
  });
  console.log(JSON.stringify(rows, (_, v) => (typeof v === "bigint" ? v.toString() : v), 2));
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
