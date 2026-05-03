import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const samsung = await prisma.brand.findUnique({
    where: { slug: "samsung" },
    include: { devices: true },
  });

  if (!samsung) {
    console.log("Samsung brand not found");
    return;
  }

  const breakdown: Record<string, number> = {};
  for (const device of samsung.devices) {
    breakdown[device.category] = (breakdown[device.category] || 0) + 1;
  }

  console.log("Samsung category breakdown:");
  for (const [cat, count] of Object.entries(breakdown).sort()) {
    console.log(`  ${cat}: ${count}`);
  }

  // List all non-SMARTPHONE devices
  console.log("\n=== NON-SMARTPHONE DEVICES ===");
  const nonPhones = samsung.devices.filter((d) => d.category !== "SMARTPHONE");
  for (const device of nonPhones) {
    console.log(`${device.name} → ${device.category}`);
  }
}

main()
  .catch((e) => console.error(e))
  .finally(async () => await prisma.$disconnect());