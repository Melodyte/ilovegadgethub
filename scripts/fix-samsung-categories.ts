import { PrismaClient, Category } from "@prisma/client";

const prisma = new PrismaClient();

function detectCategoryFromDeviceName(name: string): "SMARTPHONE" | "TABLET" | "SMARTWATCH" | "EARBUDS" {
  const lower = name.toLowerCase();

  const hasWord = (word: string) => lower.includes(word);
  const includesAny = (...words: string[]) => words.some((w) => lower.includes(w)));

  if (
    includesAny(
      "tab",
      "pad",
      "book",
      "ipad",
      "matepad",
      "mediapad",
      "multipad",
      "touchpad",
      "toughpad",
      "slatepad",
      "ideatab",
      "ideapad",
      "lepad",
      "megapad",
      "xpad",
      "vivotab",
      "playbook",
      "funbook",
      "vistatab",
      "touchbook",
      "qtab"
    ) ||
    /^\d+(\.\d+)?[\s-]inch/i.test(lower)
  ) {
    return "TABLET";
  }

  if (
    hasWord("watch") ||
    hasWord("gear") ||
    hasWord("fit") ||
    hasWord("band") ||
    includesAny("watch", "smartwatch", "allwatch", "magicwatch", "zenwatch", "prowatch", "watchfit")
  ) {
    return "SMARTWATCH";
  }

  if (
    hasWord("buds") ||
    hasWord("earbuds") ||
    hasWord("headset") ||
    hasWord("airpod") ||
    hasWord("iconx") ||
    hasWord("galaxy buds") ||
    hasWord("freebuds") ||
    hasWord("redmi buds") ||
    hasWord("noise") ||
    hasWord("earphone")
  ) {
    return "EARBUDS";
  }

  return "SMARTPHONE";
}

async function main() {
  const samsung = await prisma.brand.findUnique({
    where: { slug: "samsung" },
    include: { devices: { select: { id: true, name: true, category: true } } },
  });

  if (!samsung) {
    console.log("Samsung brand not found");
    return;
  }

  console.log(`\nTotal Samsung devices: ${samsung.devices.length}\n`);

  const categoryBreakdown: Record<string, number> = {
    SMARTPHONE: 0,
    TABLET: 0,
    SMARTWATCH: 0,
    EARBUDS: 0,
  };

  const miscategorized: { id: string; name: string; current: Category; expected: Category }[] = [];

  for (const device of samsung.devices) {
    const currentCategory = device.category as string;
    categoryBreakdown[currentCategory] = (categoryBreakdown[currentCategory] || 0) + 1;

    const expected = detectCategoryFromDeviceName(device.name);
    if (device.category !== expected) {
      miscategorized.push({
        id: device.id,
        name: device.name,
        current: device.category,
        expected,
      });
    }
  }

  console.log("=== CURRENT CATEGORY BREAKDOWN ===");
  for (const [cat, count] of Object.entries(categoryBreakdown)) {
    if (count > 0) console.log(`  ${cat}: ${count}`);
  }

  console.log(`\n=== DEVICES TO FIX: ${miscategorized.length} ===\n`);
  
  const byCurrent: Record<string, { name: string; expected: Category }[]> = {};
  const byExpected: Record<string, { name: string; current: Category }[]> = {};

  for (const d of miscategorized) {
    if (!byCurrent[d.current]) byCurrent[d.current] = [];
    byCurrent[d.current].push({ name: d.name, expected: d.expected });
    if (!byExpected[d.expected]) byExpected[d.expected] = [];
    byExpected[d.expected].push({ name: d.name, current: d.current });
  }

  console.log("Currently labeled as (wrong):");
  for (const [cat, devices] of Object.entries(byCurrent)) {
    console.log(`  ${cat} (${devices.length}):`);
    devices.forEach((dev) => {
      console.log(`    - ${dev.name} → should be ${dev.expected}`);
    });
  }

  console.log("\nShould be (missing from correct category):");
  for (const [cat, devices] of Object.entries(byExpected)) {
    console.log(`  ${cat} (${devices.length}):`);
    devices.forEach((dev) => {
      console.log(`    - ${dev.name} (currently ${dev.current})`);
    });
  }

  if (miscategorized.length > 0) {
    console.log("\n=== APPLYING FIXES ===\n");
    
    let fixed = 0;
    for (const d of miscategorized) {
      await prisma.device.update({
        where: { id: d.id },
        data: { category: d.expected },
      });
      fixed++;
      console.log(`Fixed: ${d.name} (${d.current} → ${d.expected})`);
    }

    console.log(`\nTotal fixed: ${fixed}`);
  }
}

main()
  .catch((e) => console.error(e))
  .finally(async () => await prisma.$disconnect());