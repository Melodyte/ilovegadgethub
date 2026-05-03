import { existsSync, readFileSync, writeFileSync } from "fs";
import {
  hasFlag,
  loadEnvLocal,
  parseListArg,
  parseNumberArg,
  parseStringArg,
  resolveBrandRefs,
  restRequest,
  specDiffPathForBrand,
  specSyncReportPathForBrand,
} from "./spec-pipeline-utils";

type Confidence = "high" | "medium";
type DiffReport = {
  candidates: Array<{
    deviceId: string;
    slug: string;
    name: string;
    confidence: Confidence;
    changedFields: string[];
    patch: Record<string, unknown>;
  }>;
};

function shouldApply(candidate: DiffReport["candidates"][number], minConfidence: "high" | "medium" | "all"): boolean {
  if (minConfidence === "all") return true;
  if (minConfidence === "medium") return candidate.confidence === "high" || candidate.confidence === "medium";
  return candidate.confidence === "high";
}

async function applyPatch(deviceId: string, patch: Record<string, unknown>, deviceName: string, brandName: string) {
  const { keyFacts, ...devicePatch } = patch;

  if (Object.keys(devicePatch).length > 0) {
    await restRequest<null>(`Device?id=eq.${deviceId}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        ...devicePatch,
        updatedAt: new Date().toISOString(),
      }),
    });
  }

  if (keyFacts) {
    const kf = keyFacts as Record<string, any>;
    const payload = {
      brand: brandName,
      model_name: deviceName,
      announced_date: kf.announcedDate,
      status: kf.status,
      display_size_in: kf.displaySizeIn,
      display_resolution_w: kf.displayResolutionW,
      display_resolution_h: kf.displayResolutionH,
      refresh_rate_hz: kf.refreshRateHz,
      chipset: kf.chipset,
      battery_mah: kf.batteryMah,
      nfc: kf.nfc,
      usb_type: kf.usbType,
      jack_3_5mm: kf.jack35mm,
      updated_at: new Date().toISOString(),
    };

    // Try POST (insert new row) first, fall back to PATCH (update existing) on 409 conflict.
    // PATCH on a non-existent row silently succeeds in PostgREST without creating anything.
    try {
      await restRequest<null>(`device_key_facts`, {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ device_id: deviceId, ...payload }),
      });
    } catch {
      await restRequest<null>(`device_key_facts?device_id=eq.${deviceId}`, {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify(payload),
      });
    }
  }
}

async function runBrand(brandSlug: string, minConfidence: "high" | "medium" | "all", limit: number, dryRun: boolean) {
  const diffFile = specDiffPathForBrand(brandSlug);
  if (!existsSync(diffFile)) {
    console.log(`[skip:${brandSlug}] Diff file missing: ${diffFile}`);
    return;
  }

  const diff = JSON.parse(readFileSync(diffFile, "utf8")) as DiffReport;
  const selected = diff.candidates.filter((candidate) => shouldApply(candidate, minConfidence)).slice(0, limit > 0 ? limit : Number.MAX_SAFE_INTEGER);

  const failed: Array<{ deviceId: string; slug: string; error: string }> = [];
  let updated = 0;

  const brandName = brandSlug.charAt(0).toUpperCase() + brandSlug.slice(1); // Simple mapping

  if (!dryRun) {
    for (const candidate of selected) {
      try {
        await applyPatch(candidate.deviceId, candidate.patch, candidate.name, brandName);
        updated += 1;
      } catch (error) {
        failed.push({
          deviceId: candidate.deviceId,
          slug: candidate.slug,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }

  const report = {
    generatedAt: new Date().toISOString(),
    brand: brandSlug,
    minConfidence,
    dryRun,
    selectedCount: selected.length,
    updatedCount: dryRun ? 0 : updated,
    failedCount: failed.length,
    failed,
    selectedSample: selected.slice(0, 80).map((item) => ({
      slug: item.slug,
      name: item.name,
      confidence: item.confidence,
      changedFields: item.changedFields,
    })),
  };
  const reportFile = specSyncReportPathForBrand(brandSlug);
  writeFileSync(reportFile, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

async function main() {
  loadEnvLocal();
  const args = process.argv.slice(2);
  const requested = parseListArg(args, "brands");
  const minConfidence = (parseStringArg(args, "confidence", "high") || "high") as "high" | "medium" | "all";
  const limit = parseNumberArg(args, "limit", 0);
  const dryRun = hasFlag(args, "dry-run");
  const brands = resolveBrandRefs(requested);
  if (brands.length === 0) {
    throw new Error("No brands resolved. Use --brands=samsung,apple or ensure .cache/gsmarena/<brand> exists.");
  }
  if (!["high", "medium", "all"].includes(minConfidence)) {
    throw new Error("Invalid --confidence value. Use high, medium, or all.");
  }

  for (const brand of brands) {
    await runBrand(brand.slug, minConfidence, limit, dryRun);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
