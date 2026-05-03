import { PrismaClient } from "@prisma/client";
import { loadEnvLocal } from "./spec-pipeline-utils";

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;
  const prisma = new PrismaClient();

  const [sectionCount, itemCount, factCount, issueCount, section, item, fact, issue] = await Promise.all([
    prisma.deviceSpecSection.count(),
    prisma.deviceSpecItem.count(),
    prisma.deviceKeyFacts.count(),
    prisma.deviceFactIssue.count(),
    prisma.deviceSpecSection.findFirst({
      orderBy: [{ createdAt: "desc" }],
      select: {
        id: true,
        deviceId: true,
        sectionName: true,
        sortOrder: true,
        sourceType: true,
        sourceUrl: true,
      },
    }),
    prisma.deviceSpecItem.findFirst({
      orderBy: [{ createdAt: "desc" }],
      select: {
        id: true,
        deviceId: true,
        sectionId: true,
        sectionName: true,
        label: true,
        value: true,
        sortOrder: true,
      },
    }),
    prisma.deviceKeyFacts.findFirst({
      orderBy: [{ updatedAt: "desc" }],
      select: {
        id: true,
        deviceId: true,
        brand: true,
        modelName: true,
        announcedDate: true,
        status: true,
        displaySizeIn: true,
        displayResolutionW: true,
        displayResolutionH: true,
        refreshRateHz: true,
        chipset: true,
        batteryMah: true,
        nfc: true,
        esim: true,
        usbType: true,
        jack35mm: true,
      },
    }),
    prisma.deviceFactIssue.findFirst({
      orderBy: [{ createdAt: "desc" }],
      select: {
        id: true,
        deviceId: true,
        fieldKey: true,
        rawValue: true,
        parsedValue: true,
        confidence: true,
        reason: true,
        status: true,
      },
    }),
  ]);

  console.log(
    JSON.stringify(
      {
        counts: {
          device_spec_sections: sectionCount,
          device_spec_items: itemCount,
          device_key_facts: factCount,
          device_fact_issues: issueCount,
        },
        sample: {
          device_spec_sections: section,
          device_spec_items: item,
          device_key_facts: fact,
          device_fact_issues: issue,
        },
      },
      (_, value) => (typeof value === "bigint" ? value.toString() : value),
      2,
    ),
  );

  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
