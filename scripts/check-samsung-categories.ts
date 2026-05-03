import { PrismaClient, Category } from "@prisma/client";

const prisma = new PrismaClient();

function detectCategoryFromDeviceName(name: string): "SMARTPHONE" | "TABLET" | "SMARTWATCH" | "EARBUDS" {
  const lower = name.toLowerCase();

  const hasWord = (word: string) => lower.includes(word);
  const includesAny = (...words: string[]) => words.some((w) => lower.includes(w));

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

  const miscategorized: { id: string; name: string; current: Category; expected: Category }[] = [];
  const correctlyCategorized: { id: string; name: string; category: Category }[] = [];

  for (const device of samsung.devices) {
    const expected = detectCategoryFromDeviceName(device.name);
    if (device.category !== expected) {
      miscategorized.push({
        id: device.id,
        name: device.name,
        current: device.category,
        expected,
      });
    } else {
      correctlyCategorized.push(device);
    }
  }

  console.log(`Correctly categorized: ${correctlyCategorized.length}`);
  console.log(`Miscategorized: ${miscategorized.length}\n`);

  if (miscategorized.length > 0) {
    console.log("=== DEVICES TO FIX ===\n");
    miscategorized.forEach((d) => {
      console.log(`${d.name}`);
      console.log(`  Current: ${d.current} → Expected: ${d.expected}`);
      console.log();
    });

    console.log("\n=== SUMMARY BY CATEGORY ===");
    const byCurrent: Record<string, string[]> = {};
    const byExpected: Record<string, string[]> = {};

    for (const d of miscategorized) {
      if (!byCurrent[d.current]) byCurrent[d.current] = [];
      byCurrent[d.current].push(d.name);
      if (!byExpected[d.expected]) byExpected[d.expected] = [];
      byExpected[d.expected].push(d.name);
    }

    console.log("\nBy current category (wrongly assigned as):");
    for (const [cat, names] of Object.entries(byCurrent)) {
      console.log(`  ${cat}: ${names.length}`);
    }

    console.log("\nShould be:");
    for (const [cat, names] of Object.entries(byExpected)) {
      console.log(`  ${cat}: ${names.length}`);
    }
  }
}

main()
  .catch((e) => console.error(e))
  .finally(async () => await prisma.$disconnect());