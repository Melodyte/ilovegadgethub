import { PrismaClient, Prisma } from "@prisma/client";
import { buildRawSections, extractKeyFacts } from "../src/lib/specs/pivot";
import { hasFlag, loadEnvLocal, parseNumberArg, parseStringArg } from "./spec-pipeline-utils";

type DeviceRow = {
  id: string;
  name: string;
  brand: { name: string; slug: string };
  announcedDate: Date | null;
  fullSpecs: Prisma.JsonValue | null;
  displaySpecs: Prisma.JsonValue | null;
  performanceSpecs: Prisma.JsonValue | null;
  cameraSpecs: Prisma.JsonValue | null;
  batterySpecs: Prisma.JsonValue | null;
  connectivitySpecs: Prisma.JsonValue | null;
  designSpecs: Prisma.JsonValue | null;
  softwareSpecs: Prisma.JsonValue | null;
};

function toJson(value: unknown): Prisma.InputJsonValue | Prisma.JsonNull {
  if (value === null || value === undefined) return Prisma.JsonNull;
  return value as Prisma.InputJsonValue;
}

function confidenceDecimal(value: number): Prisma.Decimal {
  return new Prisma.Decimal(Math.max(0, Math.min(1, value)).toFixed(3));
}

function rawValueKey(value: string | null): string {
  return (value || "").trim();
}

async function fetchDevices(
  prisma: PrismaClient,
  brand: string,
  limit: number,
  offset: number,
  missingPivotOnly: boolean,
): Promise<DeviceRow[]> {
  return prisma.device.findMany({
    where: {
      ...(brand ? { brand: { slug: brand } } : {}),
      ...(missingPivotOnly
        ? {
            OR: [
              { keyFacts: null },
              { specSections: { none: {} } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "asc" },
    take: limit,
    skip: offset,
    select: {
      id: true,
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
      brand: { select: { name: true, slug: true } },
    },
  }) as unknown as DeviceRow[];
}

async function upsertDevicePivot(
  prisma: PrismaClient,
  device: DeviceRow,
  parserVersion: string,
  dryRun: boolean,
  sectionsOnly: boolean,
) {
  const sections = buildRawSections({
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

  const extracted = sectionsOnly ? null : extractKeyFacts({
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

  if (dryRun) {
    return {
      sections: sections.length,
      items: sections.reduce((sum, section) => sum + section.items.length, 0),
      facts: sectionsOnly ? 0 : 1,
      issues: extracted?.issues.length || 0,
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.deviceSpecItem.deleteMany({ where: { deviceId: device.id } });
    await tx.deviceSpecSection.deleteMany({ where: { deviceId: device.id } });

    if (sections.length > 0) {
      await tx.deviceSpecSection.createMany({
        data: sections.map((section) => ({
          deviceId: device.id,
          sectionName: section.sectionName,
          sortOrder: section.sortOrder,
          sourceType: "aggregator_import",
          sourceUrl: "internal://device-json/full-specs",
          sourceSnapshotId: parserVersion,
        })),
      });

      const sectionRows = await tx.deviceSpecSection.findMany({
        where: { deviceId: device.id },
        select: { id: true, sectionName: true },
      });
      const sectionIdByName = new Map(sectionRows.map((section) => [section.sectionName, section.id]));
      const itemRows = sections.flatMap((section) => {
        const sectionId = sectionIdByName.get(section.sectionName);
        if (!sectionId) return [];
        return section.items.map((item) => ({
          deviceId: device.id,
          sectionId,
          sectionName: section.sectionName,
          label: item.label,
          value: item.value,
          sortOrder: item.sortOrder,
          sourceSnapshotId: parserVersion,
        }));
      });

      if (itemRows.length > 0) {
        await tx.deviceSpecItem.createMany({
          data: itemRows,
        });
      }
    }

    if (sectionsOnly || !extracted) return;

    await tx.deviceKeyFacts.upsert({
      where: { deviceId: device.id },
      create: {
        deviceId: device.id,
        brand: extracted.facts.brand,
        modelName: extracted.facts.modelName,
        announcedDate: extracted.facts.announcedDate,
        status: extracted.facts.status,
        displaySizeIn: extracted.facts.displaySizeIn,
        displayResolutionW: extracted.facts.displayResolutionW,
        displayResolutionH: extracted.facts.displayResolutionH,
        refreshRateHz: extracted.facts.refreshRateHz,
        chipset: extracted.facts.chipset,
        ramOptionsGb: toJson(extracted.facts.ramOptionsGb),
        storageOptionsGb: toJson(extracted.facts.storageOptionsGb),
        cardSlot: extracted.facts.cardSlot,
        batteryMah: extracted.facts.batteryMah,
        nfc: extracted.facts.nfc,
        esim: extracted.facts.esim,
        usbType: extracted.facts.usbType,
        jack35mm: extracted.facts.jack35mm,
        parserVersion,
        confidenceJson: toJson(extracted.facts.confidenceByField),
      },
      update: {
        brand: extracted.facts.brand,
        modelName: extracted.facts.modelName,
        announcedDate: extracted.facts.announcedDate,
        status: extracted.facts.status,
        displaySizeIn: extracted.facts.displaySizeIn,
        displayResolutionW: extracted.facts.displayResolutionW,
        displayResolutionH: extracted.facts.displayResolutionH,
        refreshRateHz: extracted.facts.refreshRateHz,
        chipset: extracted.facts.chipset,
        ramOptionsGb: toJson(extracted.facts.ramOptionsGb),
        storageOptionsGb: toJson(extracted.facts.storageOptionsGb),
        cardSlot: extracted.facts.cardSlot,
        batteryMah: extracted.facts.batteryMah,
        nfc: extracted.facts.nfc,
        esim: extracted.facts.esim,
        usbType: extracted.facts.usbType,
        jack35mm: extracted.facts.jack35mm,
        parserVersion,
        confidenceJson: toJson(extracted.facts.confidenceByField),
        updatedAt: new Date(),
      },
    });

    const openIssueKeys = new Set(extracted.issues.map((issue) => `${issue.fieldKey}::${rawValueKey(issue.rawValue)}`));

    for (const issue of extracted.issues) {
      await tx.deviceFactIssue.upsert({
        where: {
          deviceId_fieldKey_rawValueKey_parserVersion: {
            deviceId: device.id,
            fieldKey: issue.fieldKey,
            rawValueKey: rawValueKey(issue.rawValue),
            parserVersion,
          },
        },
        create: {
          deviceId: device.id,
          fieldKey: issue.fieldKey,
          rawValue: issue.rawValue,
          rawValueKey: rawValueKey(issue.rawValue),
          parsedValue: toJson(issue.parsedValue),
          confidence: confidenceDecimal(issue.confidence),
          reason: issue.reason,
          parserVersion,
          status: "OPEN",
        },
        update: {
          rawValue: issue.rawValue,
          parsedValue: toJson(issue.parsedValue),
          confidence: confidenceDecimal(issue.confidence),
          reason: issue.reason,
          status: "OPEN",
          updatedAt: new Date(),
        },
      });
    }

    // Resolve only key-fact issues from the same parser that are no longer low-confidence.
    const existingOpen = await tx.deviceFactIssue.findMany({
      where: {
        deviceId: device.id,
        parserVersion,
        status: { in: ["OPEN", "NEEDS_RESEARCH"] },
      },
      select: { id: true, fieldKey: true, rawValueKey: true },
    });

    for (const existing of existingOpen) {
      const key = `${existing.fieldKey}::${existing.rawValueKey}`;
      if (!openIssueKeys.has(key)) {
        await tx.deviceFactIssue.update({
          where: { id: existing.id },
          data: { status: "RESOLVED", updatedAt: new Date() },
        });
      }
    }
  }, { maxWait: 30_000, timeout: 300_000 });

  return {
    sections: sections.length,
    items: sections.reduce((sum, section) => sum + section.items.length, 0),
    facts: sectionsOnly ? 0 : 1,
    issues: extracted?.issues.length || 0,
  };
}

async function main() {
  loadEnvLocal();

  const args = process.argv.slice(2);
  if (hasFlag(args, "direct-url") && process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;
  const brand = parseStringArg(args, "brand", "");
  const limit = parseNumberArg(args, "limit", 200);
  const offset = parseNumberArg(args, "offset", 0);
  const dryRun = hasFlag(args, "dry-run");
  const missingPivotOnly = hasFlag(args, "missing-pivot-only");
  const sectionsOnly = hasFlag(args, "sections-only");
  const parserVersion = parseStringArg(args, "parser-version", "key-facts-v1");

  const prisma = new PrismaClient();
  const devices = await fetchDevices(prisma, brand, limit, offset, missingPivotOnly);

  const counters = {
    devices: devices.length,
    sections: 0,
    items: 0,
    factsUpserted: 0,
    openIssues: 0,
  };

  for (const device of devices) {
    const result = await upsertDevicePivot(prisma, device, parserVersion, dryRun, sectionsOnly);
    counters.sections += result.sections;
    counters.items += result.items;
    counters.factsUpserted += result.facts;
    counters.openIssues += result.issues;
  }

  console.log(
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        dryRun,
        brand: brand || "all",
        limit,
        offset,
        missingPivotOnly,
        sectionsOnly,
        parserVersion,
        ...counters,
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
