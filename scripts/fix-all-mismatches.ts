import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  // Fix 1: Devices with inch sizes wrongly categorized as SMARTPHONE
  const inchPattern = /^\d+(\.\d+)?[\s-]inch/i;
  
  const allDevices = await prisma.device.findMany({
    select: { id: true, name: true, category: true, brand: { select: { name: true } } },
  });

  const toFixToTablet: { id: string; name: string; brand: string }[] = [];

  for (const d of allDevices) {
    if (d.category === "SMARTPHONE" && inchPattern.test(d.name)) {
      toFixToTablet.push({ id: d.id, name: d.name, brand: d.brand.name });
    }
  }

  console.log(`=== FIXING TABLET MISCLASSIFICATIONS ===`);
  console.log(`Found ${toFixToTablet.length} devices with inch sizes wrongly in SMARTPHONE\n`);

  for (const d of toFixToTablet) {
    console.log(`${d.brand} - ${d.name}`);
  }

  if (toFixToTablet.length > 0) {
    console.log("\nApplying fixes...");
    for (const d of toFixToTablet) {
      await prisma.device.update({
        where: { id: d.id },
        data: { category: "TABLET" },
      });
    }
    console.log(`Fixed ${toFixToTablet.length} devices → TABLET`);
  }

  // Fix 2: Check SMARTWATCH category for devices that should be EARBUDS
  console.log(`\n=== CHECKING SMARTWATCH CATEGORY ===`);
  
  const watchDevices = await prisma.device.findMany({
    where: { category: "SMARTWATCH" },
    select: { id: true, name: true, brand: { select: { name: true } } },
    orderBy: { name: "asc" },
  });

  const shouldBeEarbuds = watchDevices.filter(d => {
    const name = d.name.toLowerCase();
    return (
      name.includes("buds") ||
      name.includes("earbuds") ||
      name.includes("headset") ||
      name.includes("airpod") ||
      name.includes("iconx") ||
      name.includes("freebuds") ||
      name.includes("redmi buds") ||
      name.includes("noise") ||
      name.includes("earphone")
    );
  });

  if (shouldBeEarbuds.length > 0) {
    console.log(`\nFound ${shouldBeEarbuds.length} devices in SMARTWATCH that should be EARBUDS:`);
    for (const d of shouldBeEarbuds) {
      console.log(`${d.brand.name} - ${d.name}`);
    }
    
    console.log("\nMoving them to EARBUDS...");
    for (const d of shouldBeEarbuds) {
      await prisma.device.update({
        where: { id: d.id },
        data: { category: "EARBUDS" },
      });
    }
    console.log(`Fixed ${shouldBeEarbuds.length} devices → EARBUDS`);
  } else {
    console.log("No earbuds found in SMARTWATCH category");
  }

  // Fix 3: Check EARBUDS category for devices that should be SMARTWATCH
  console.log(`\n=== CHECKING EARBUDS CATEGORY ===`);
  
  const earbudDevices = await prisma.device.findMany({
    where: { category: "EARBUDS" },
    select: { id: true, name: true, brand: { select: { name: true } } },
    orderBy: { name: "asc" },
  });

  const shouldBeWatch = earbudDevices.filter(d => {
    const name = d.name.toLowerCase();
    return (
      name.includes("watch") ||
      name.includes("gear") ||
      name.includes("fit ") ||
      name.includes("band")
    );
  });

  if (shouldBeWatch.length > 0) {
    console.log(`\nFound ${shouldBeWatch.length} devices in EARBUDS that should be SMARTWATCH:`);
    for (const d of shouldBeWatch) {
      console.log(`${d.brand.name} - ${d.name}`);
    }
  } else {
    console.log("No watches found in EARBUDS category");
  }

  // Final summary
  console.log(`\n=== FINAL CATEGORY COUNTS ===`);
  const counts = await prisma.device.groupBy({
    by: ["category"],
    _count: { category: true },
  });
  
  for (const c of counts.sort((a, b) => a.category.localeCompare(b.category))) {
    console.log(`${c.category}: ${c._count.category}`);
  }
}

main()
  .catch((e) => console.error(e))
  .finally(async () => await prisma.$disconnect());