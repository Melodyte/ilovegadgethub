import { PrismaClient } from "@prisma/client";
import { buildRawSections } from "../src/lib/specs/pivot";
import { loadEnvLocal, parseStringArg } from "./spec-pipeline-utils";

function stable(value: unknown): string {
  return JSON.stringify(value ?? null);
}

function normalizeSections(
  sections: Array<{
    sectionName: string;
    items: Array<{ label: string; value: string }>;
  }>,
) {
  const normalized: Record<string, Record<string, string>> = {};
  for (const section of sections) {
    if (!normalized[section.sectionName]) normalized[section.sectionName] = {};
    for (const item of section.items) {
      normalized[section.sectionName][item.label] = item.value;
    }
  }
  return normalized;
}

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;

  const args = process.argv.slice(2);
  const brand = parseStringArg(args, "brand", "samsung");
  const prisma = new PrismaClient();

  const devices = await prisma.device.findMany({
    where: { brand: { slug: brand } },
    select: {
      id: true,
      slug: true,
      name: true,
      announcedDate: true,
      fullSpecs: true,
      displaySpecs: true,
      performanceSpecs: true,
      cameraSpecs: true,
      batterySpecs: true,
      connectivitySpecs: true,
      designSpecs: true,
      softwareSpecs: true,
      brand: { select: { name: true } },
      specSections: {
        orderBy: [{ sortOrder: "asc" }, { sectionName: "asc" }],
        select: {
          sectionName: true,
          sortOrder: true,
          items: {
            orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
            select: { label: true, value: true, sortOrder: true },
          },
        },
      },
    },
  });

  const mismatches: Array<{ slug: string; reason: string }> = [];
  for (const device of devices) {
    const expectedSections = buildRawSections({
      name: device.name,
      brandName: device.brand.name,
      announcedDate: device.announcedDate,
      fullSpecs: device.fullSpecs,
      displaySpecs: device.displaySpecs,
      performanceSpecs: device.performanceSpecs,
      cameraSpecs: device.cameraSpecs,
      batterySpecs: device.batterySpecs,
      connectivitySpecs: device.connectivitySpecs,
      designSpecs: device.designSpecs,
      softwareSpecs: device.softwareSpecs,
    });

    const expected = normalizeSections(
      expectedSections.map((section) => ({
        sectionName: section.sectionName,
        items: section.items.map((item) => ({ label: item.label, value: item.value })),
      })),
    );
    const actual = normalizeSections(
      device.specSections.map((section) => ({
        sectionName: section.sectionName,
        items: section.items.map((item) => ({ label: item.label, value: item.value })),
      })),
    );

    if (stable(expected) !== stable(actual)) {
      mismatches.push({ slug: device.slug, reason: "Pivot section rows differ from buildRawSections output" });
    }
  }

  console.log(
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        brand,
        devices: devices.length,
        pivotMismatchCount: mismatches.length,
        mismatchSample: mismatches.slice(0, 50),
      },
      null,
      2,
    ),
  );

  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
