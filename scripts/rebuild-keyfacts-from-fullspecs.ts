import { Prisma, PrismaClient } from "@prisma/client";
import { extractKeyFacts } from "../src/lib/specs/pivot";
import { loadEnvLocal, parseGsmaDate, parseNumberArg, parseStringArg, hasFlag } from "./spec-pipeline-utils";

type DeviceRow = {
  id: string;
  name: string;
  brand: { name: string; slug: string };
  fullSpecs: Prisma.JsonValue | null;
  displaySpecs: Prisma.JsonValue | null;
  performanceSpecs: Prisma.JsonValue | null;
  cameraSpecs: Prisma.JsonValue | null;
  batterySpecs: Prisma.JsonValue | null;
  connectivitySpecs: Prisma.JsonValue | null;
  designSpecs: Prisma.JsonValue | null;
  softwareSpecs: Prisma.JsonValue | null;
  announcedDate: Date | null;
  releaseDate: Date | null;
};

function toJson(value: unknown): Prisma.InputJsonValue | Prisma.JsonNull {
  if (value === null || value === undefined) return Prisma.JsonNull;
  return value as Prisma.InputJsonValue;
}

function asSectionMap(value: unknown): Record<string, Record<string, unknown>> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, Record<string, unknown>>;
}

async function fetchDevices(
  prisma: PrismaClient,
  brand: string,
  limit: number,
  offset: number,
  missingOnly: boolean,
): Promise<DeviceRow[]> {
  return prisma.device.findMany({
    where: {
      ...(brand ? { brand: { slug: brand } } : {}),
      ...(missingOnly ? { keyFacts: { is: null } } : {}),
    },
    orderBy: { createdAt: "asc" },
    take: limit,
    skip: offset,
    select: {
      id: true,
      name: true,
      fullSpecs: true,
      displaySpecs: true,
      performanceSpecs: true,
      cameraSpecs: true,
      batterySpecs: true,
      connectivitySpecs: true,
      designSpecs: true,
      softwareSpecs: true,
      announcedDate: true,
      releaseDate: true,
      brand: { select: { name: true, slug: true } },
    },
  }) as unknown as DeviceRow[];
}

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;

  const args = process.argv.slice(2);
  const brand = parseStringArg(args, "brand", "samsung");
  const limit = parseNumberArg(args, "limit", 500);
  const offset = parseNumberArg(args, "offset", 0);
  const parserVersion = parseStringArg(args, "parser-version", "key-facts-v1");
  const missingOnly = hasFlag(args, "missing-only");
  const dryRun = hasFlag(args, "dry-run");

  const prisma = new PrismaClient();
  const devices = await fetchDevices(prisma, brand, limit, offset, missingOnly);

  const counters = {
    scanned: devices.length,
    keyFactsUpserted: 0,
    announcedDateUpdated: 0,
    releaseDateUpdated: 0,
  };

  for (const device of devices) {
    const sections = asSectionMap(device.fullSpecs);
    const launch = sections.Launch || {};
    const launchAnnounced = typeof launch.Announced === "string" ? launch.Announced : null;
    const launchStatus = typeof launch.Status === "string" ? launch.Status : null;
    const parsedAnnounced = parseGsmaDate(launchAnnounced || undefined);
    const parsedRelease = parseGsmaDate(launchStatus || undefined);

    const { facts } = extractKeyFacts({
      name: device.name,
      brandName: device.brand.name,
      announcedDate: parsedAnnounced ?? device.announcedDate,
      fullSpecs: device.fullSpecs,
      displaySpecs: device.displaySpecs,
      performanceSpecs: device.performanceSpecs,
      cameraSpecs: device.cameraSpecs,
      batterySpecs: device.batterySpecs,
      connectivitySpecs: device.connectivitySpecs,
      designSpecs: device.designSpecs,
      softwareSpecs: device.softwareSpecs,
    });

    if (dryRun) continue;

    await prisma.deviceKeyFacts.upsert({
      where: { deviceId: device.id },
      create: {
        deviceId: device.id,
        brand: facts.brand,
        modelName: facts.modelName,
        announcedDate: facts.announcedDate,
        status: facts.status,
        displaySizeIn: facts.displaySizeIn,
        displayResolutionW: facts.displayResolutionW,
        displayResolutionH: facts.displayResolutionH,
        refreshRateHz: facts.refreshRateHz,
        chipset: facts.chipset,
        ramOptionsGb: toJson(facts.ramOptionsGb),
        storageOptionsGb: toJson(facts.storageOptionsGb),
        cardSlot: facts.cardSlot,
        batteryMah: facts.batteryMah,
        nfc: facts.nfc,
        esim: facts.esim,
        usbType: facts.usbType,
        jack35mm: facts.jack35mm,
        parserVersion,
        confidenceJson: toJson(facts.confidenceByField),
      },
      update: {
        brand: facts.brand,
        modelName: facts.modelName,
        announcedDate: facts.announcedDate,
        status: facts.status,
        displaySizeIn: facts.displaySizeIn,
        displayResolutionW: facts.displayResolutionW,
        displayResolutionH: facts.displayResolutionH,
        refreshRateHz: facts.refreshRateHz,
        chipset: facts.chipset,
        ramOptionsGb: toJson(facts.ramOptionsGb),
        storageOptionsGb: toJson(facts.storageOptionsGb),
        cardSlot: facts.cardSlot,
        batteryMah: facts.batteryMah,
        nfc: facts.nfc,
        esim: facts.esim,
        usbType: facts.usbType,
        jack35mm: facts.jack35mm,
        parserVersion,
        confidenceJson: toJson(facts.confidenceByField),
        updatedAt: new Date(),
      },
    });
    counters.keyFactsUpserted += 1;

    const devicePatch: Record<string, Date> = {};
    if (parsedAnnounced && (!device.announcedDate || device.announcedDate.getTime() !== parsedAnnounced.getTime())) {
      devicePatch.announcedDate = parsedAnnounced;
    }
    if (parsedRelease && (!device.releaseDate || device.releaseDate.getTime() !== parsedRelease.getTime())) {
      devicePatch.releaseDate = parsedRelease;
    }
    if (Object.keys(devicePatch).length > 0) {
      await prisma.device.update({
        where: { id: device.id },
        data: devicePatch,
      });
      if (devicePatch.announcedDate) counters.announcedDateUpdated += 1;
      if (devicePatch.releaseDate) counters.releaseDateUpdated += 1;
    }
  }

  console.log(
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        brand,
        limit,
        offset,
        missingOnly,
        dryRun,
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
