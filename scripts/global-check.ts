import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  // Get all devices grouped by category
  const categories = await prisma.device.groupBy({
    by: ["category"],
    _count: { category: true },
  });

  console.log("=== Global category breakdown ===\n");
  for (const c of categories) {
    console.log(`${c.category}: ${c._count.category}`);
  }

  // Now check for potential mismatches across all brands
  console.log("\n=== Checking for mismatches ===\n");

  const allDevices = await prisma.device.findMany({
    select: { id: true, name: true, category: true, brand: { select: { slug: true } } },
  });

  const issues: typeof allDevices = [];

  for (const d of allDevices) {
    const name = d.name.toLowerCase();
    const cat = d.category;
    const brand = d.brand.slug;

    // Phones with tablet/watch keywords
    if (cat === "SMARTPHONE") {
      if (name.includes("tab ") || name.includes("ipad") || name.includes("matepad") || 
          name.includes("watch") || name.includes("gear") || name.includes("fit ") || 
          name.includes("band") || name.includes("buds") || name.includes("earbuds") ||
          name.includes("airpods") || name === "pad" || name.endsWith(" pad") ||
          name.includes("book ") && !name.includes("notebook") && !name.includes("laptop")) {
        issues.push(d);
      }
    }
  }

  console.log(`Potential issues found: ${issues.length}`);
  
  // Group by brand
  const byBrand: Record<string, typeof issues> = {};
  for (const i of issues) {
    if (!byBrand[i.brand.slug]) byBrand[i.brand.slug] = [];
    byBrand[i.brand.slug].push(i);
  }

  for (const [brand, devs] of Object.entries(byBrand).sort()) {
    console.log(`\n=== ${brand} (${devs.length}) ===`);
    for (const dev of devs) {
      console.log(`  ${dev.name} → ${dev.category}`);
    }
  }
}

main()
  .catch((e) => console.error(e))
  .finally(async () => await prisma.$disconnect());