import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  // Check all devices with "watch" that might be wrongly categorized
  const devices = await prisma.device.findMany({
    where: {
      brand: { slug: "samsung" },
      name: { contains: "watch", mode: "insensitive" },
    },
    select: { id: true, name: true, category: true },
    orderBy: { name: "asc" },
  });

  console.log(`Samsung devices with 'watch' in name: ${devices.length}\n`);
  
  const byCategory: Record<string, typeof devices> = {};
  for (const d of devices) {
    if (!byCategory[d.category]) byCategory[d.category] = [];
    byCategory[d.category].push(d);
  }

  for (const [cat, devs] of Object.entries(byCategory)) {
    console.log(`\n=== ${cat} (${devs.length}) ===`);
    for (const d of devs) {
      console.log(`  ${d.name}`);
    }
  }

  // Also check for any edge cases in other categories
  console.log("\n\n=== CHECKING OTHER CATEGORIES ===\n");
  
  // All tablets
  const tablets = await prisma.device.findMany({
    where: { brand: { slug: "samsung" }, category: "TABLET" },
    select: { id: true, name: true, category: true },
    orderBy: { name: "asc" },
  });
  
  console.log(`Total tablets: ${tablets.length}`);
  
  // Check for any that shouldn't be tablets
  const suspiciousTablets = tablets.filter(t => 
    t.name.toLowerCase().includes("phone") || 
    t.name.toLowerCase().includes("watch") ||
    t.name.toLowerCase().includes("earbuds") ||
    t.name.toLowerCase().includes("buds")
  );
  
  if (suspiciousTablets.length > 0) {
    console.log("\nSuspicious tablets (might not be tablets):");
    for (const t of suspiciousTablets) {
      console.log(`  ${t.name}`);
    }
  }
}

main()
  .catch((e) => console.error(e))
  .finally(async () => await prisma.$disconnect());