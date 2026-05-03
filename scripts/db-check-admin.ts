import { PrismaClient } from "@prisma/client";
import { loadEnvLocal } from "./spec-pipeline-utils";

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) {
    process.env.DATABASE_URL = process.env.DIRECT_URL;
  }
  const prisma = new PrismaClient();

  const admin = await prisma.user.findUnique({
    where: { email: "admin@ilovegadgethub.com" },
    select: { id: true, email: true, role: true },
  });

  console.log(JSON.stringify({ admin }, null, 2));
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

