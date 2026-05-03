import { existsSync, readFileSync } from "fs";
import { Prisma, PrismaClient } from "@prisma/client";
import { buildRawSections, extractKeyFacts } from "../src/lib/specs/pivot";
import {
  hasFlag,
  loadEnvLocal,
  parseNumberArg,
  parseStringArg,
  parsedSpecsPathForBrand,
  stable,
} from "./spec-pipeline-utils";

type ParsedRow = {
  name: string;
  catalogName?: string;
  specPageName?: string;
  slugBase: string;
  gsmaId: string;
  fullSpecs: Prisma.JsonValue | null;
  displaySpecs: Prisma.JsonValue | null;
  performanceSpecs: Prisma.JsonValue | null;
  cameraSpecs: Prisma.JsonValue | null;
  batterySpecs: Prisma.JsonValue | null;
  connectivitySpecs: Prisma.JsonValue | null;
  designSpecs: Prisma.JsonValue | null;
  softwareSpecs: Prisma.JsonValue | null;
  announcedDate: string | null;
  releaseDate: string | null;
};

type DeviceRow = {
  id: string;
  slug: string;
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

const DEVICE_FIELDS = [
  "fullSpecs",
  "displaySpecs",
  "performanceSpecs",
  "cameraSpecs",
  "batterySpecs",
  "connectivitySpecs",
  "designSpecs",
  "softwareSpecs",
] as const;

function toJson(value: unknown): Prisma.InputJsonValue | Prisma.JsonNull {
  if (value === null || value === undefined) return Prisma.JsonNull;
  return value as Prisma.InputJsonValue;
}

function toDate(value: string | null): Date | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

function sameDate(a: Date | null, b: Date | null): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return a.getTime() === b.getTime();
}

function toCatalogModelName(rawName: string, brandName: string): string {
  const cleaned = rawName.trim();
  const escapedBrand = brandName.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const withoutBrand = cleaned.replace(new RegExp(`^${escapedBrand}[\\s:-]*`, "i"), "").trim();
  return withoutBrand || cleaned;
}

function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(stable(a ?? null)) === JSON.stringify(stable(b ?? null));
}

async function main() {
  loadEnvLocal();

  const args = process.argv.slice(2);
  if (hasFlag(args, "direct-url") && process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;
  const brand = parseStringArg(args, "brand", "samsung");
  const slug = parseStringArg(args, "slug", "").trim();
  const limit = parseNumberArg(args, "limit", 2000);
  const offset = parseNumberArg(args, "offset", 0);
  const parserVersion = parseStringArg(args, "parser-version", "snapshot-sync-v1");
  const updatePivot = hasFlag(args, "update-pivot");
  const skipKeyFacts = hasFlag(args, "skip-keyfacts");
  const parsedPath = parsedSpecsPathForBrand(brand);
  if (!existsSync(parsedPath)) throw new Error(`Parsed file not found: ${parsedPath}`);

  const parsedReport = JSON.parse(readFileSync(parsedPath, "utf8")) as { parsed: ParsedRow[] };
  const parsedBySlug = new Map<string, ParsedRow>();
  for (const parsed of parsedReport.parsed) {
    parsedBySlug.set(`${parsed.slugBase}-${parsed.gsmaId}`, parsed);
    parsedBySlug.set(parsed.slugBase, parsed);
  }

  const prisma = new PrismaClient();
  const devices = (await prisma.device.findMany({
    where: {
      brand: { slug: brand },
      ...(slug ? { slug } : {}),
    },
    orderBy: { createdAt: "asc" },
    skip: offset,
    take: limit,
    select: {
      id: true,
      slug: true,
      name: true,
      announcedDate: true,
      releaseDate: true,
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
  })) as unknown as DeviceRow[];

  const counters = {
    scanned: devices.length,
    matched: 0,
    unmatched: 0,
    deviceUpdated: 0,
    keyFactsUpserted: 0,
    pivotUpdated: 0,
  };

  for (const device of devices) {
    const parsed = parsedBySlug.get(device.slug);
    if (!parsed) {
      counters.unmatched += 1;
      continue;
    }
    counters.matched += 1;

    const devicePatch: Record<string, unknown> = {};
    let specsChanged = false;

    const catalogModelName = (parsed.catalogName || toCatalogModelName(parsed.name, device.brand.name)).trim();
    if (device.name !== catalogModelName) {
      devicePatch.name = catalogModelName;
    }

    for (const field of DEVICE_FIELDS) {
      if (!sameJson(device[field], parsed[field])) {
        devicePatch[field] = parsed[field] as Prisma.InputJsonValue;
        specsChanged = true;
      }
    }

    const parsedAnnounced = toDate(parsed.announcedDate);
    const parsedRelease = toDate(parsed.releaseDate);
    if (!sameDate(device.announcedDate, parsedAnnounced)) devicePatch.announcedDate = parsedAnnounced;
    if (!sameDate(device.releaseDate, parsedRelease)) devicePatch.releaseDate = parsedRelease;

    if (Object.keys(devicePatch).length > 0) {
      await prisma.device.update({
        where: { id: device.id },
        data: devicePatch,
      });
      counters.deviceUpdated += 1;
    }

    if (!skipKeyFacts) {
      const { facts } = extractKeyFacts({
        name: catalogModelName,
        brandName: device.brand.name,
        announcedDate: parsedAnnounced,
        fullSpecs: parsed.fullSpecs,
        displaySpecs: parsed.displaySpecs,
        performanceSpecs: parsed.performanceSpecs,
        cameraSpecs: parsed.cameraSpecs,
        batterySpecs: parsed.batterySpecs,
        connectivitySpecs: parsed.connectivitySpecs,
        designSpecs: parsed.designSpecs,
        softwareSpecs: parsed.softwareSpecs,
      });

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
    }

    if (updatePivot) {
      const sections = buildRawSections({
        name: catalogModelName,
        brandName: device.brand.name,
        announcedDate: parsedAnnounced,
        fullSpecs: parsed.fullSpecs,
        displaySpecs: parsed.displaySpecs,
        performanceSpecs: parsed.performanceSpecs,
        cameraSpecs: parsed.cameraSpecs,
        batterySpecs: parsed.batterySpecs,
        connectivitySpecs: parsed.connectivitySpecs,
        designSpecs: parsed.designSpecs,
        softwareSpecs: parsed.softwareSpecs,
      });

      await prisma.deviceSpecItem.deleteMany({ where: { deviceId: device.id } });
      await prisma.deviceSpecSection.deleteMany({ where: { deviceId: device.id } });

      for (const section of sections) {
        const created = await prisma.deviceSpecSection.create({
          data: {
            deviceId: device.id,
            sectionName: section.sectionName,
            sortOrder: section.sortOrder,
            sourceType: "aggregator_import",
            sourceUrl: `snapshot://${brand}/${device.slug}`,
            sourceSnapshotId: parserVersion,
          },
          select: { id: true },
        });
        if (section.items.length > 0) {
          await prisma.deviceSpecItem.createMany({
            data: section.items.map((item) => ({
              sectionId: created.id,
              deviceId: device.id,
              sectionName: section.sectionName,
              label: item.label,
              value: item.value,
              sortOrder: item.sortOrder,
              sourceSnapshotId: parserVersion,
            })),
          });
        }
      }
      counters.pivotUpdated += 1;
    }

    if (counters.matched % 100 === 0) {
      console.log(
        JSON.stringify(
          {
            progress: counters.matched,
            scanned: counters.scanned,
            deviceUpdated: counters.deviceUpdated,
            keyFactsUpserted: counters.keyFactsUpserted,
            pivotUpdated: counters.pivotUpdated,
          },
          null,
          2,
        ),
      );
    }
  }

  console.log(
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        brand,
        slug: slug || null,
        limit,
        offset,
        parserVersion,
        updatePivot,
        skipKeyFacts,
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
