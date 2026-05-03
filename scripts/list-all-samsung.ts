import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const samsung = await prisma.brand.findUnique({
    where: { slug: "samsung" },
    include: { devices: { select: { id: true, name: true, category: true } } },
  });

  if (!samsung) return;

  console.log("=== All Samsung devices by category ===\n");

  const categories: Record<string, typeof samsung.devices> = {};
  for (const d of samsung.devices) {
    if (!categories[d.category]) categories[d.category] = [];
    categories[d.category].push(d);
  }

  for (const [cat, devices] of Object.entries(categories).sort()) {
    console.log(`\n=== ${cat} (${devices.length}) ===`);
    devices.forEach(d => console.log(`  ${d.name}`));
  }
}

main()
  .catch((e) => console.error(e))
  .finally(async () => await prisma.$disconnect());