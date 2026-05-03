import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  // Look for Galaxy Note tablets that might be wrongly categorized
  const devices = await prisma.device.findMany({
    where: {
      brand: { slug: "samsung" },
      name: {
        contains: "Note",
        mode: "insensitive",
      },
    },
    select: { id: true, name: true, category: true },
    orderBy: { name: "asc" },
  });

  console.log("=== Samsung devices with 'Note' in name ===\n");
  for (const d of devices) {
    console.log(`${d.name} → ${d.category}`);
  }

  // Also check for any devices with "Pro" that might be tablets or watches wrongly categorized
  console.log("\n=== Samsung devices with 'Pro' in name ===\n");
  const proDevices = await prisma.device.findMany({
    where: {
      brand: { slug: "samsung" },
      name: { contains: "Pro", mode: "insensitive" },
    },
    select: { id: true, name: true, category: true },
    orderBy: { name: "asc" },
  });
  for (const d of proDevices) {
    console.log(`${d.name} → ${d.category}`);
  }
}

main()
  .catch((e) => console.error(e))
  .finally(async () => await prisma.$disconnect());