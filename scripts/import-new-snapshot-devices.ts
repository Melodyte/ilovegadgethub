import { existsSync, readFileSync } from "fs";
import path from "path";
import * as cheerio from "cheerio";
import { Category, Prisma, PrismaClient, Status } from "@prisma/client";
import { extractKeyFacts } from "../src/lib/specs/pivot";
import {
  detectCategoryFromDeviceName,
  loadEnvLocal,
  parseGsmaDate,
  parseListArg,
  parsedSpecsPathForBrand,
  slugToBrandName,
  stripBrandPrefix,
} from "./spec-pipeline-utils";

type ReportRow = {
  brand: string;
  name: string;
  gsmaId: string;
  url: string;
};

type ParsedRow = {
  name: string;
  catalogName?: string;
  specPageName?: string;
  slugBase: string;
  gsmaId: string;
  detailHtmlFile: string;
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

function parseNumber(value: string | undefined): number | null {
  if (!value) return null;
  const match = value.replace(/,/g, "").match(/\d+/);
  return match ? Number(match[0]) : null;
}

function readJson<T>(filePath: string): T {
  return JSON.parse(readFileSync(filePath, "utf8")) as T;
}

function toJson(value: unknown): Prisma.InputJsonValue | Prisma.JsonNull {
  if (value === null || value === undefined) return Prisma.JsonNull;
  return value as Prisma.InputJsonValue;
}

function extractImages(detailHtmlFile: string): string[] {
  if (!existsSync(detailHtmlFile)) return ["/images/placeholder.svg"];
  const html = readFileSync(detailHtmlFile, "utf8");
  const $ = cheerio.load(html);
  const galleryImages = new Set<string>();
  $(".specs-photo-main img, .article-info-meta img, .article-info-line img").each((_, element) => {
    const src = $(element).attr("src") || $(element).attr("data-src");
    if (src) galleryImages.add(src.startsWith("http") ? src : `https:${src}`);
  });
  return galleryImages.size > 0 ? Array.from(galleryImages) : ["/images/placeholder.svg"];
}

async function main() {
  loadEnvLocal();
  if (process.argv.includes("--direct-url") && process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;

  const requestedBrands = new Set(parseListArg(process.argv.slice(2), "brands"));
  const reportPath = path.resolve(process.cwd(), ".cache", "gsmarena", "new-gsmarena-vs-cache.json");
  const report = readJson<{ newlyListed: ReportRow[] }>(reportPath);
  const rows = report.newlyListed.filter((row) => requestedBrands.size === 0 || requestedBrands.has(row.brand));

  const prisma = new PrismaClient();
  const parsedCache = new Map<string, ParsedRow[]>();
  const counters = { scanned: rows.length, created: 0, skippedExisting: 0, keyFactsUpserted: 0 };

  for (const row of rows) {
    const parsedRows = parsedCache.get(row.brand) || (() => {
      const parsedPath = parsedSpecsPathForBrand(row.brand);
      const parsed = readJson<{ parsed: ParsedRow[] }>(parsedPath).parsed;
      parsedCache.set(row.brand, parsed);
      return parsed;
    })();

    const parsed = parsedRows.find((item) => item.gsmaId === row.gsmaId);
    if (!parsed) throw new Error(`Parsed row missing for ${row.brand} ${row.gsmaId}`);

    const slug = `${parsed.slugBase}-${parsed.gsmaId}`;
    const existing = await prisma.device.findUnique({ where: { slug }, select: { id: true } });
    if (existing) {
      counters.skippedExisting += 1;
      continue;
    }

    const brand = await prisma.brand.upsert({
      where: { slug: row.brand },
      update: { name: slugToBrandName(row.brand) },
      create: {
        name: slugToBrandName(row.brand),
        slug: row.brand,
        logo: `/images/brands/${row.brand}.svg`,
        description: `${slugToBrandName(row.brand)} devices imported from GSMArena sources.`,
      },
      select: { id: true, name: true },
    });

    const catalogName = (parsed.catalogName || stripBrandPrefix(parsed.specPageName || parsed.name, brand.name) || parsed.name).trim();
    const fullName = (parsed.specPageName || parsed.name || `${brand.name} ${catalogName}`).trim();
    const images = extractImages(parsed.detailHtmlFile);
    const fullSpecs = (parsed.fullSpecs as Record<string, Record<string, string>> | null) || {};
    const misc = fullSpecs.Misc || {};
    const features = fullSpecs.Features || {};
    const announcedDate = parsed.announcedDate ? new Date(parsed.announcedDate) : parseGsmaDate(fullSpecs.Launch?.Announced);
    const releaseDate = parsed.releaseDate ? new Date(parsed.releaseDate) : parseGsmaDate(fullSpecs.Launch?.Status);

    const created = await prisma.device.create({
      data: {
        name: catalogName,
        slug,
        brandId: brand.id,
        category: Category[detectCategoryFromDeviceName(fullName)],
        releaseDate,
        announcedDate,
        price: parseNumber(misc.Price),
        priceHistory: [],
        images,
        mainImage: images[0],
        displaySpecs: toJson(parsed.displaySpecs),
        performanceSpecs: toJson(parsed.performanceSpecs),
        cameraSpecs: toJson(parsed.cameraSpecs),
        batterySpecs: toJson(parsed.batterySpecs),
        connectivitySpecs: toJson(parsed.connectivitySpecs),
        designSpecs: toJson(parsed.designSpecs),
        softwareSpecs: toJson(parsed.softwareSpecs),
        fullSpecs: toJson(parsed.fullSpecs),
        specialFeatures: Object.values(features)
          .flatMap((value) => value.split(","))
          .map((value) => value.trim())
          .filter(Boolean)
          .slice(0, 25),
        views: 0,
        status: Status.PUBLISHED,
        featured: false,
        metaTitle: `${fullName} specifications and review | ilovegadgethub`,
        metaDescription: `${fullName} complete specifications, key features, and comparisons on ilovegadgethub.`,
      },
      select: { id: true },
    });
    counters.created += 1;

    const { facts } = extractKeyFacts({
      name: catalogName,
      brandName: brand.name,
      announcedDate,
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
      where: { deviceId: created.id },
      create: {
        deviceId: created.id,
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
        parserVersion: "snapshot-sync-v1",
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
        parserVersion: "snapshot-sync-v1",
        confidenceJson: toJson(facts.confidenceByField),
        updatedAt: new Date(),
      },
    });
    counters.keyFactsUpserted += 1;
  }

  await prisma.$disconnect();
  console.log(JSON.stringify(counters, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
