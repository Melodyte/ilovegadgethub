import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "fs";
import path from "path";
import {
  detailsDirForBrand,
  extractSpecPageDeviceNameFromHtml,
  extractSpecsSectionsFromHtml,
  loadEnvLocal,
  manifestPathForBrand,
  parseListArg,
  parsedSpecsPathForBrand,
  resolveBrandRefs,
  SnapshotManifest,
  toDerivedSpecs,
  ParsedDeviceSpecs,
} from "./spec-pipeline-utils";

function parseBrand(brandSlug: string) {
  const detailsDir = detailsDirForBrand(brandSlug);
  const manifestFile = manifestPathForBrand(brandSlug);
  const outputFile = parsedSpecsPathForBrand(brandSlug);
  if (!existsSync(manifestFile) || !existsSync(detailsDir)) {
    console.log(`[skip:${brandSlug}] Missing manifest or details directory`);
    return;
  }

  const manifest = JSON.parse(readFileSync(manifestFile, "utf8")) as SnapshotManifest;
  const byId = new Map(manifest.devices.map((d) => [d.gsmaId, d] as const));
  const files = readdirSync(detailsDir).filter((file) => file.endsWith(".html")).sort((a, b) => a.localeCompare(b));

  const parsed: ParsedDeviceSpecs[] = [];
  for (const file of files) {
    const fullPath = path.join(detailsDir, file);
    const html = readFileSync(fullPath, "utf8");
    const sections = extractSpecsSectionsFromHtml(html);
    const idMatch = file.match(/-(\d+)\.html$/i);
    const gsmaId = idMatch?.[1];
    if (!gsmaId) continue;

    const device = byId.get(gsmaId);
    if (!device) continue;

    const specPageName = extractSpecPageDeviceNameFromHtml(html) || device.name;
    const derived = toDerivedSpecs(sections);
    parsed.push({
      name: specPageName,
      catalogName: device.name,
      specPageName,
      slugBase: device.slugBase,
      gsmaId,
      sourcePage: device.sourcePage,
      deviceUrl: device.deviceUrl,
      detailHtmlFile: fullPath,
      parsedAt: new Date().toISOString(),
      ...derived,
    });
  }

  mkdirSync(path.dirname(outputFile), { recursive: true });
  const report = {
    generatedAt: new Date().toISOString(),
    brand: brandSlug,
    detailsDir,
    htmlFileCount: files.length,
    parsedCount: parsed.length,
    parsed,
  };
  writeFileSync(outputFile, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ brand: brandSlug, parsedCount: parsed.length, outputFile }, null, 2));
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
    parseBrand(brand.slug);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
