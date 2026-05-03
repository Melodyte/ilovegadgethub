import { existsSync, readFileSync, writeFileSync } from "fs";
import {
  isEmptyValue,
  loadEnvLocal,
  normalizeName,
  parseListArg,
  parsedSpecsPathForBrand,
  resolveBrandRefs,
  restRequest,
  specDiffPathForBrand,
  stable,
} from "./spec-pipeline-utils";

type DeviceDbRow = {
  id: string;
  name: string;
  slug: string;
  brandId: string;
  fullSpecs: unknown;
  displaySpecs: unknown;
  performanceSpecs: unknown;
  cameraSpecs: unknown;
  batterySpecs: unknown;
  connectivitySpecs: unknown;
  designSpecs: unknown;
  softwareSpecs: unknown;
  announcedDate: string | null;
  releaseDate: string | null;
  keyFacts: unknown;
};

type ParsedReport = {
  brand: string;
  parsed: Array<{
    name: string;
    slugBase: string;
    gsmaId: string;
    deviceUrl: string;
    fullSpecs: unknown;
    displaySpecs: unknown;
    performanceSpecs: unknown;
    cameraSpecs: unknown;
    batterySpecs: unknown;
    connectivitySpecs: unknown;
    designSpecs: unknown;
    softwareSpecs: unknown;
    announcedDate: string | null;
    releaseDate: string | null;
    keyFacts: unknown;
  }>;
};

type Confidence = "high" | "medium";

const FIELDS = [
  "fullSpecs",
  "displaySpecs",
  "performanceSpecs",
  "cameraSpecs",
  "batterySpecs",
  "connectivitySpecs",
  "designSpecs",
  "softwareSpecs",
  "announcedDate",
  "releaseDate",
  "keyFacts",
] as const;

async function getBrandId(brandSlug: string): Promise<string | null> {
  const rows = await restRequest<Array<{ id: string }>>(`Brand?slug=eq.${encodeURIComponent(brandSlug)}&select=id&limit=1`, { method: "GET" });
  return rows[0]?.id || null;
}

async function getBrandDevices(brandId: string): Promise<DeviceDbRow[]> {
  const all: DeviceDbRow[] = [];
  const chunkSize = 1000;
  let offset = 0;

  while (true) {
    const rows = await restRequest<DeviceDbRow[]>(
      `Device?brandId=eq.${brandId}&select=id,name,slug,brandId,fullSpecs,displaySpecs,performanceSpecs,cameraSpecs,batterySpecs,connectivitySpecs,designSpecs,softwareSpecs,announcedDate,releaseDate,keyFacts:device_key_facts(*)&limit=${chunkSize}&offset=${offset}`,
      { method: "GET" },
    );
    all.push(...rows);
    if (rows.length < chunkSize) break;
    offset += chunkSize;
  }
  return all;
}

function compareField(dbValue: unknown, parsedValue: unknown) {
  if (isEmptyValue(parsedValue)) return { changed: false, confidence: "medium" as Confidence };
  const a = JSON.stringify(stable(dbValue ?? {}));
  const b = JSON.stringify(stable(parsedValue ?? {}));
  if (a === b) return { changed: false, confidence: "medium" as Confidence };

  if (isEmptyValue(dbValue) && !isEmptyValue(parsedValue)) {
    return { changed: true, confidence: "high" as Confidence };
  }
  return { changed: true, confidence: "medium" as Confidence };
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function normalizeDbKeyFacts(raw: unknown): Record<string, unknown> {
  // PostgREST one-to-one embedding may return object or array with one row.
  const row = Array.isArray(raw) ? asRecord(raw[0]) : asRecord(raw);
  return {
    announcedDate: row.announced_date ?? null,
    status: row.status ?? null,
    displaySizeIn: row.display_size_in ?? null,
    displayResolutionW: row.display_resolution_w ?? null,
    displayResolutionH: row.display_resolution_h ?? null,
    refreshRateHz: row.refresh_rate_hz ?? null,
    chipset: row.chipset ?? null,
    batteryMah: row.battery_mah ?? null,
    nfc: row.nfc ?? null,
    esim: row.esim ?? null,
    usbType: row.usb_type ?? null,
    jack35mm: row.jack_3_5mm ?? null,
  };
}

function normalizeParsedKeyFacts(raw: unknown): Record<string, unknown> {
  const row = asRecord(raw);
  return {
    announcedDate: row.announcedDate ?? null,
    status: row.status ?? null,
    displaySizeIn: row.displaySizeIn ?? null,
    displayResolutionW: row.displayResolutionW ?? null,
    displayResolutionH: row.displayResolutionH ?? null,
    refreshRateHz: row.refreshRateHz ?? null,
    chipset: row.chipset ?? null,
    batteryMah: row.batteryMah ?? null,
    nfc: row.nfc ?? null,
    esim: row.esim ?? null,
    usbType: row.usbType ?? null,
    jack35mm: row.jack35mm ?? null,
  };
}

async function runBrand(brandSlug: string) {
  const parsedPath = parsedSpecsPathForBrand(brandSlug);
  if (!existsSync(parsedPath)) {
    console.log(`[skip:${brandSlug}] Parsed specs file missing: ${parsedPath}`);
    return;
  }

  const brandId = await getBrandId(brandSlug);
  if (!brandId) {
    console.log(`[skip:${brandSlug}] Brand not found in DB`);
    return;
  }

  const parsedReport = JSON.parse(readFileSync(parsedPath, "utf8")) as ParsedReport;
  const devices = await getBrandDevices(brandId);
  const bySlug = new Map(devices.map((row) => [row.slug, row] as const));
  const byName = new Map<string, DeviceDbRow[]>();
  for (const row of devices) {
    const key = normalizeName(row.name);
    const arr = byName.get(key) || [];
    arr.push(row);
    byName.set(key, arr);
  }

  const candidates: Array<{
    brand: string;
    deviceId: string;
    slug: string;
    name: string;
    gsmaId: string;
    matchedBy: "slug" | "name";
    confidence: Confidence;
    changedFields: string[];
    patch: Record<string, unknown>;
    sourceUrl: string;
  }> = [];

  const unmatched: Array<{ name: string; slugBase: string; gsmaId: string }> = [];
  for (const parsed of parsedReport.parsed) {
    const exactSlug = `${parsed.slugBase}-${parsed.gsmaId}`;
    const maybeShortSlug = parsed.slugBase;
    const bySlugMatch = bySlug.get(exactSlug) || bySlug.get(maybeShortSlug);
    let db = bySlugMatch;
    let matchedBy: "slug" | "name" = "slug";
    if (!db) {
      const nameMatches = byName.get(normalizeName(parsed.name)) || [];
      if (nameMatches.length === 1) {
        db = nameMatches[0];
        matchedBy = "name";
      }
    }

    if (!db) {
      unmatched.push({ name: parsed.name, slugBase: parsed.slugBase, gsmaId: parsed.gsmaId });
      continue;
    }

    const patch: Record<string, unknown> = {};
    const fieldConfidence: Confidence[] = [];
    const changedFields: string[] = [];
    for (const field of FIELDS) {
      const comparison =
        field === "keyFacts"
          ? compareField(normalizeDbKeyFacts(db[field]), normalizeParsedKeyFacts(parsed[field]))
          : compareField(db[field], parsed[field]);
      if (!comparison.changed) continue;
      patch[field] = parsed[field];
      changedFields.push(field);
      fieldConfidence.push(comparison.confidence);
    }

    if (changedFields.length === 0) continue;
    const confidence: Confidence = fieldConfidence.every((value) => value === "high") ? "high" : "medium";
    candidates.push({
      brand: brandSlug,
      deviceId: db.id,
      slug: db.slug,
      name: db.name,
      gsmaId: parsed.gsmaId,
      matchedBy,
      confidence,
      changedFields,
      patch,
      sourceUrl: parsed.deviceUrl,
    });
  }

  const report = {
    generatedAt: new Date().toISOString(),
    brand: brandSlug,
    dbDeviceCount: devices.length,
    parsedDeviceCount: parsedReport.parsed.length,
    unmatchedCount: unmatched.length,
    unmatchedSample: unmatched.slice(0, 100),
    updateCandidatesCount: candidates.length,
    highConfidenceCount: candidates.filter((c) => c.confidence === "high").length,
    mediumConfidenceCount: candidates.filter((c) => c.confidence === "medium").length,
    candidates,
  };
  const outputFile = specDiffPathForBrand(brandSlug);
  writeFileSync(outputFile, JSON.stringify(report, null, 2));
  console.log(
    JSON.stringify(
      {
        brand: brandSlug,
        parsed: parsedReport.parsed.length,
        candidates: candidates.length,
        unmatched: unmatched.length,
        outputFile,
      },
      null,
      2,
    ),
  );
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
