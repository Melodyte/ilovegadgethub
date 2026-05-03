import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const result = await prisma.device.updateMany({
    where: { category: { in: ["SMARTPHONE", "TABLET"] } },
    data: { category: "MOBILE_DEVICES" }
  });
  
  console.log(`Updated ${result.count} devices to MOBILE_DEVICES`);
  
  const counts = await prisma.device.groupBy({
    by: ["category"],
    _count: { category: true }
  });
  
  console.log("\nCategory counts:");
  counts.forEach(c => console.log(`  ${c.category}: ${c._count.category}`));
}

main()
  .catch(e => console.error(e))
  .finally(() => prisma.$disconnect());