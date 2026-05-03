import { existsSync, readFileSync, writeFileSync } from "fs";
import {
  loadEnvLocal,
  parseListArg,
  qualityReportPathForBrand,
  resolveBrandRefs,
  restRequest,
  specDiffPathForBrand,
} from "./spec-pipeline-utils";

type DeviceCoverageRow = {
  id: string;
  slug: string;
  name: string;
  fullSpecs: unknown;
  displaySpecs: unknown;
  performanceSpecs: unknown;
  cameraSpecs: unknown;
  batterySpecs: unknown;
  connectivitySpecs: unknown;
  designSpecs: unknown;
  softwareSpecs: unknown;
};

const FIELDS = [
  "fullSpecs",
  "displaySpecs",
  "performanceSpecs",
  "cameraSpecs",
  "batterySpecs",
  "connectivitySpecs",
  "designSpecs",
  "softwareSpecs",
] as const;

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  return {};
}

function isPopulated(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") return Object.keys(value as Record<string, unknown>).length > 0;
  return true;
}

async function getBrandId(brandSlug: string): Promise<string | null> {
  const rows = await restRequest<Array<{ id: string }>>(`Brand?slug=eq.${encodeURIComponent(brandSlug)}&select=id&limit=1`, { method: "GET" });
  return rows[0]?.id || null;
}

async function getBrandDevices(brandId: string): Promise<DeviceCoverageRow[]> {
  const all: DeviceCoverageRow[] = [];
  const chunkSize = 1000;
  let offset = 0;
  while (true) {
    const rows = await restRequest<DeviceCoverageRow[]>(
      `Device?brandId=eq.${brandId}&select=id,slug,name,fullSpecs,displaySpecs,performanceSpecs,cameraSpecs,batterySpecs,connectivitySpecs,designSpecs,softwareSpecs&limit=${chunkSize}&offset=${offset}`,
      { method: "GET" },
    );
    all.push(...rows);
    if (rows.length < chunkSize) break;
    offset += chunkSize;
  }
  return all;
}

async function runBrand(brandSlug: string) {
  const brandId = await getBrandId(brandSlug);
  if (!brandId) {
    console.log(`[skip:${brandSlug}] Brand not found`);
    return;
  }
  const rows = await getBrandDevices(brandId);
  if (rows.length === 0) {
    console.log(`[skip:${brandSlug}] No devices found`);
    return;
  }

  const fieldCoverage = Object.fromEntries(
    FIELDS.map((field) => {
      const populated = rows.filter((row) => isPopulated(row[field])).length;
      return [
        field,
        {
          populated,
          missing: rows.length - populated,
          coveragePct: Number(((populated / rows.length) * 100).toFixed(2)),
        },
      ];
    }),
  );

  const missingHighlights = rows
    .filter((row) => {
      const full = asRecord(row.fullSpecs);
      const hasTests = isPopulated(full.Tests);
      const hasModels = isPopulated(asRecord(full.Misc).Models);
      const hasBatteryMah = String(asRecord(row.batterySpecs).capacityMah || "").trim().length > 0;
      return !hasTests || !hasModels || !hasBatteryMah;
    })
    .slice(0, 120)
    .map((row) => {
      const full = asRecord(row.fullSpecs);
      return {
        slug: row.slug,
        name: row.name,
        missingTests: !isPopulated(full.Tests),
        missingModels: !isPopulated(asRecord(full.Misc).Models),
        missingBatteryMah: String(asRecord(row.batterySpecs).capacityMah || "").trim().length === 0,
      };
    });

  let pendingDiffCount = 0;
  const diffFile = specDiffPathForBrand(brandSlug);
  if (existsSync(diffFile)) {
    const diff = JSON.parse(readFileSync(diffFile, "utf8")) as { updateCandidatesCount?: number };
    pendingDiffCount = diff.updateCandidatesCount || 0;
  }

  const report = {
    generatedAt: new Date().toISOString(),
    brand: brandSlug,
    deviceCount: rows.length,
    fieldCoverage,
    pendingDiffCount,
    missingHighlightsCount: missingHighlights.length,
    missingHighlights,
  };
  const outputFile = qualityReportPathForBrand(brandSlug);
  writeFileSync(outputFile, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ brand: brandSlug, deviceCount: rows.length, pendingDiffCount, outputFile }, null, 2));
}

async function main() {
  loadEnvLocal();
  const args = process.argv.slice(2);
  const requested = parseListArg(args, "brands");
  const brands = resolveBrandRefs(requested);
  if (brands.length === 0) {
    throw new Error("No brands resolved. Use --brands=samsung,apple or ensure .cache/gsmarena/<brand> exists.");
  }
  for (const brand of brands) {
    await runBrand(brand.slug);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
