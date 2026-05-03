import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  // Get all Samsung devices grouped by category
  const samsung = await prisma.brand.findUnique({
    where: { slug: "samsung" },
    include: { devices: { select: { id: true, name: true, category: true } } },
  });

  if (!samsung) return;

  const mismatches: { name: string; category: string }[] = [];

  for (const d of samsung.devices) {
    const name = d.name.toLowerCase();
    const cat = d.category;

    // Check tablets that have "phone" in name or are smartphones
    if (cat === "TABLET") {
      if (name.includes("phone") || name.includes("galaxy s") || name.includes("galaxy a") || name.includes("galaxy m") || name.includes("galaxy f") || name.includes("galaxy z") || name.includes("galaxy j") || name.includes("galaxy c") || name.includes("galaxy on") || name.includes("galaxy y") || name.includes("galaxy e")) {
        mismatches.push({ name: d.name, category: d.category });
      }
    }

    // Check smartphones that have tablet/watch/earbuds keywords
    if (cat === "SMARTPHONE") {
      if (name.includes("tab") || name.includes("pad") || name.includes("book") || name.includes("watch") || name.includes("gear") || name.includes("fit") || name.includes("band") || name.includes("buds") || name.includes("earbuds")) {
        mismatches.push({ name: d.name, category: d.category });
      }
    }

    // Check watches that shouldn't be watches
    if (cat === "SMARTWATCH") {
      // All watches should be in smartwatch category, this is fine
    }
  }

  console.log(`Potential mismatches: ${mismatches.length}`);
  for (const m of mismatches) {
    console.log(`  ${m.name} (${m.category})`);
  }

  // Also list all categories with sample names
  console.log("\n=== Category breakdown with samples ===");
  const breakdown: Record<string, string[]> = {};
  for (const d of samsung.devices) {
    if (!breakdown[d.category]) breakdown[d.category] = [];
    if (breakdown[d.category].length < 5) breakdown[d.category].push(d.name);
  }
  for (const [cat, names] of Object.entries(breakdown)) {
    console.log(`\n${cat}:`);
    names.forEach(n => console.log(`  - ${n}`));
  }
}

main()
  .catch((e) => console.error(e))
  .finally(async () => await prisma.$disconnect());