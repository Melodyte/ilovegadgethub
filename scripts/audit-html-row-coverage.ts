import { existsSync, readFileSync } from "fs";
import path from "path";
import * as cheerio from "cheerio";
import { PrismaClient } from "@prisma/client";
import {
  detailsDirForBrand,
  extractSpecsSectionsFromHtml,
  loadEnvLocal,
  manifestPathForBrand,
  parseStringArg,
  stable,
  type SnapshotManifest,
  type SpecSections,
} from "./spec-pipeline-utils";

function stringify(value: unknown): string {
  return JSON.stringify(stable(value ?? null));
}

function sectionCounts(sections: SpecSections): Record<string, number> {
  return Object.fromEntries(Object.entries(sections).map(([name, rows]) => [name, Object.keys(rows).length]));
}

function countHtmlRows(html: string) {
  const $ = cheerio.load(html);
  let totalRows = 0;
  let continuationRows = 0;
  $("#specs-list table tr").each((_, row) => {
    const value = $(row).find("td.nfo").first().text().trim();
    if (!value) return;
    totalRows += 1;
    const label = $(row).find("td.ttl").first().text().trim();
    if (!label) continuationRows += 1;
  });
  return { totalRows, continuationRows };
}

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;

  const args = process.argv.slice(2);
  const brand = parseStringArg(args, "brand", "samsung");
  const manifestPath = manifestPathForBrand(brand);
  const detailsDir = detailsDirForBrand(brand);
  if (!existsSync(manifestPath)) throw new Error(`Manifest not found: ${manifestPath}`);
  if (!existsSync(detailsDir)) throw new Error(`Details directory not found: ${detailsDir}`);

  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as SnapshotManifest;
  const prisma = new PrismaClient();
  const devices = await prisma.device.findMany({
    where: { brand: { slug: brand } },
    select: { slug: true, name: true, fullSpecs: true },
  });
  const dbBySlug = new Map(devices.map((device) => [device.slug, device]));

  const issues: Array<{
    slug: string;
    name: string;
    reason: string;
    htmlRows?: number;
    continuationRows?: number;
    directSectionCounts?: Record<string, number>;
    dbSectionCounts?: Record<string, number>;
  }> = [];

  let htmlRows = 0;
  let continuationRows = 0;
  let coveredDevices = 0;

  for (const snapshotDevice of manifest.devices) {
    const detailPath = path.join(detailsDir, `${snapshotDevice.slugBase}-${snapshotDevice.gsmaId}.html`);
    if (!existsSync(detailPath)) {
      issues.push({ slug: snapshotDevice.slugBase, name: snapshotDevice.name, reason: "Missing detail HTML file" });
      continue;
    }

    const html = readFileSync(detailPath, "utf8");
    const rowCounts = countHtmlRows(html);
    htmlRows += rowCounts.totalRows;
    continuationRows += rowCounts.continuationRows;

    const directSections = extractSpecsSectionsFromHtml(html);
    const db = dbBySlug.get(`${snapshotDevice.slugBase}-${snapshotDevice.gsmaId}`) || dbBySlug.get(snapshotDevice.slugBase);
    if (!db) {
      issues.push({
        slug: snapshotDevice.slugBase,
        name: snapshotDevice.name,
        reason: "No DB device match for snapshot slug",
        htmlRows: rowCounts.totalRows,
        continuationRows: rowCounts.continuationRows,
        directSectionCounts: sectionCounts(directSections),
      });
      continue;
    }

    if (stringify(db.fullSpecs) !== stringify(directSections)) {
      issues.push({
        slug: db.slug,
        name: db.name,
        reason: "DB fullSpecs does not match direct HTML parse",
        htmlRows: rowCounts.totalRows,
        continuationRows: rowCounts.continuationRows,
        directSectionCounts: sectionCounts(directSections),
        dbSectionCounts: sectionCounts((db.fullSpecs || {}) as SpecSections),
      });
      continue;
    }

    coveredDevices += 1;
  }

  console.log(
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        brand,
        snapshotDevices: manifest.devices.length,
        dbDevices: devices.length,
        coveredDevices,
        htmlRows,
        continuationRows,
        totalIssues: issues.length,
        sampleIssues: issues.slice(0, 20),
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
