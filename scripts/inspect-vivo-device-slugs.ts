import { PrismaClient } from "@prisma/client";
import { loadEnvLocal } from "./spec-pipeline-utils";

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;

  const prisma = new PrismaClient();
  const count = await prisma.device.count({ where: { brand: { slug: "vivo" } } });
  const rows = await prisma.device.findMany({
    where: { brand: { slug: "vivo" } },
    select: { slug: true, name: true, mainImage: true },
    take: 40,
    orderBy: { slug: "asc" },
  });
  console.log(JSON.stringify({ count, sample: rows }, null, 2));
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
