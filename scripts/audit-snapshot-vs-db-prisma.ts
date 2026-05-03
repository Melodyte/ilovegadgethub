import { existsSync, readFileSync } from "fs";
import { PrismaClient } from "@prisma/client";
import {
  loadEnvLocal,
  parseStringArg,
  parsedSpecsPathForBrand,
  parseGsmaDate,
  stable,
} from "./spec-pipeline-utils";

type ParsedRow = {
  name: string;
  catalogName?: string;
  specPageName?: string;
  slugBase: string;
  gsmaId: string;
  fullSpecs: unknown;
  displaySpecs: unknown;
  performanceSpecs: unknown;
  cameraSpecs: unknown;
  batterySpecs: unknown;
  connectivitySpecs: unknown;
  designSpecs: unknown;
  softwareSpecs: unknown;
};

function stringify(value: unknown): string {
  return JSON.stringify(stable(value ?? null));
}

function dateOnly(value: Date | null): string | null {
  if (!value) return null;
  return value.toISOString().slice(0, 10);
}

function asMap<T>(value: T[] | T | null | undefined): T | null {
  if (Array.isArray(value)) return (value[0] || null) as T | null;
  return (value || null) as T | null;
}

function toCatalogModelName(rawName: string, brandName: string): string {
  const cleaned = rawName.trim();
  const escapedBrand = brandName.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const withoutBrand = cleaned.replace(new RegExp(`^${escapedBrand}[\\s:-]*`, "i"), "").trim();
  return withoutBrand || cleaned;
}

async function main() {
  loadEnvLocal();

  const args = process.argv.slice(2);
  if (args.includes("--direct-url") && process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;
  const brand = parseStringArg(args, "brand", "samsung");
  const parsedPath = parsedSpecsPathForBrand(brand);
  if (!existsSync(parsedPath)) throw new Error(`Parsed specs file not found: ${parsedPath}`);

  const parsedReport = JSON.parse(readFileSync(parsedPath, "utf8")) as { parsed: ParsedRow[] };
  const parsedBySlug = new Map<string, ParsedRow>();
  for (const p of parsedReport.parsed) {
    parsedBySlug.set(`${p.slugBase}-${p.gsmaId}`, p);
    parsedBySlug.set(p.slugBase, p);
  }

  const prisma = new PrismaClient();
  const devices = await prisma.device.findMany({
    where: { brand: { slug: brand } },
    select: {
      id: true,
      slug: true,
      name: true,
      brand: { select: { name: true } },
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
      keyFacts: { select: { id: true } },
    },
  });

  const fields = [
    "fullSpecs",
    "displaySpecs",
    "performanceSpecs",
    "cameraSpecs",
    "batterySpecs",
    "connectivitySpecs",
    "designSpecs",
    "softwareSpecs",
  ] as const;

  const issues: Array<{ slug: string; field: string; reason: string }> = [];
  for (const device of devices) {
    const parsed = parsedBySlug.get(device.slug);
    if (!parsed) {
      issues.push({ slug: device.slug, field: "mapping", reason: "No parsed snapshot match by slug/slugBase-gsmaId" });
      continue;
    }

    const expectedCatalogName = (parsed.catalogName || toCatalogModelName(parsed.name, device.brand.name)).trim();
    if (device.name !== expectedCatalogName) {
      issues.push({ slug: device.slug, field: "name", reason: `Device name differs from expected catalog model name (${device.name} !== ${expectedCatalogName})` });
    }

    for (const field of fields) {
      if (stringify(device[field]) !== stringify(parsed[field])) {
        issues.push({ slug: device.slug, field, reason: "DB value differs from parsed snapshot value" });
      }
    }

    const launch = (parsed.fullSpecs as Record<string, Record<string, string>> | null)?.Launch || {};
    const parsedAnnounced = parseGsmaDate(launch.Announced);
    const parsedRelease = parseGsmaDate(launch.Status);
    if (dateOnly(device.announcedDate) !== dateOnly(parsedAnnounced)) {
      issues.push({ slug: device.slug, field: "announcedDate", reason: "Device announcedDate differs from parsed Launch.Announced" });
    }
    if (dateOnly(device.releaseDate) !== dateOnly(parsedRelease)) {
      issues.push({ slug: device.slug, field: "releaseDate", reason: "Device releaseDate differs from parsed Launch.Status" });
    }

    if (!asMap(device.keyFacts)) {
      issues.push({ slug: device.slug, field: "keyFacts", reason: "Missing device_key_facts relation row" });
    }
  }

  const byField = new Map<string, number>();
  for (const issue of issues) byField.set(issue.field, (byField.get(issue.field) || 0) + 1);

  console.log(
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        brand,
        devices: devices.length,
        parsedRows: parsedReport.parsed.length,
        totalIssues: issues.length,
        issuesByField: Object.fromEntries(Array.from(byField.entries()).sort((a, b) => b[1] - a[1])),
        sampleIssues: issues.slice(0, 30),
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
