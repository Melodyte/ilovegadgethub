import { existsSync, readFileSync } from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import { hasFlag, loadEnvLocal, normalizeName, parseListArg, parseNumberArg } from "./spec-pipeline-utils";

type ManifestDevice = {
  name: string;
  slugBase: string;
  gsmaId: string;
  deviceUrl: string;
};

type SnapshotManifest = {
  devices: ManifestDevice[];
};

type DeviceRow = {
  id: string;
  slug: string;
  name: string;
  mainImage: string | null;
  images: string[];
  brand: { slug: string };
};

type Candidate = {
  sourceUrl: string;
  candidateImage: string | null;
  expectedSlug: string;
  expectedName: string;
  confidenceScore: number;
  reasonCodes: string[];
  notes: string;
};

function manifestPath(brand: string) {
  return path.resolve(process.cwd(), ".cache", "gsmarena", brand, `${brand}-device-manifest.json`);
}

function detailsPath(brand: string, slug: string) {
  return path.resolve(process.cwd(), ".cache", "gsmarena", brand, "details", `${slug}.html`);
}

function extractGsmaImageFromDetailHtml(filePath: string): string | null {
  if (!existsSync(filePath)) return null;
  const html = readFileSync(filePath, "utf8");
  const match = html.match(/(?:https?:)?\/\/fdn2?\.gsmarena\.com\/vv\/bigpic\/[^"'\s)]+/i);
  if (!match) return null;
  return match[0].startsWith("http") ? match[0] : `https:${match[0]}`;
}

function sameSlug(deviceSlug: string, expectedSlug: string) {
  if (deviceSlug === expectedSlug) return true;
  const expectedBase = expectedSlug.replace(/-\d+$/, "");
  return deviceSlug === expectedBase;
}

function imageContainsExpectedSlug(candidateImage: string | null, expectedSlug: string) {
  if (!candidateImage) return false;
  const normalizedCandidate = normalizeName(candidateImage).replace(/\s+/g, "-");
  const normalizedExpected = normalizeName(expectedSlug).replace(/\s+/g, "-");
  return normalizedCandidate.includes(normalizedExpected);
}

function buildCandidate(device: DeviceRow, manifestDevice: ManifestDevice | null): Candidate | null {
  if (!manifestDevice) {
    return {
      sourceUrl: "",
      candidateImage: null,
      expectedSlug: "",
      expectedName: "",
      confidenceScore: 0,
      reasonCodes: ["NO_MANIFEST_MATCH"],
      notes: "No manifest record matched this DB device slug.",
    };
  }

  const expectedSlug = `${manifestDevice.slugBase}-${manifestDevice.gsmaId}`;
  const candidateImage = extractGsmaImageFromDetailHtml(detailsPath(device.brand.slug, expectedSlug));
  const expectedBase = expectedSlug.replace(/-\d+$/, "");
  const currentImage = device.mainImage || "";

  const reasonCodes: string[] = [];
  let confidence = 0;

  if (sameSlug(device.slug, expectedSlug)) {
    confidence += 0.45;
  } else {
    reasonCodes.push("SLUG_MISMATCH");
  }

  if (normalizeName(device.name) === normalizeName(manifestDevice.name)) {
    confidence += 0.35;
  } else {
    reasonCodes.push("NAME_MISMATCH");
  }

  if (candidateImage) {
    confidence += 0.1;
  } else {
    reasonCodes.push("MISSING_CANDIDATE_IMAGE");
  }

  if (imageContainsExpectedSlug(candidateImage, expectedSlug) || imageContainsExpectedSlug(candidateImage, expectedBase)) {
    confidence += 0.1;
  } else {
    reasonCodes.push("IMAGE_PATH_WEAK_MATCH");
  }

  if (currentImage.includes(`${expectedBase}.`)) {
    confidence += 0.1;
  } else {
    reasonCodes.push("CURRENT_IMAGE_FILENAME_WEAK_MATCH");
  }

  if (!currentImage || currentImage.includes("placeholder.svg") || currentImage.includes("generic-device.svg")) {
    reasonCodes.push("LOW_QUALITY_CURRENT_IMAGE");
  }

  const normalizedScore = Math.max(0, Math.min(1, Number(confidence.toFixed(3))));
  const notes = reasonCodes.length > 0 ? reasonCodes.join(", ") : "High confidence";

  return {
    sourceUrl: manifestDevice.deviceUrl,
    candidateImage,
    expectedSlug,
    expectedName: manifestDevice.name,
    confidenceScore: normalizedScore,
    reasonCodes,
    notes,
  };
}

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;

  const args = process.argv.slice(2);
  const brands = parseListArg(args, "brands");
  const threshold = parseNumberArg(args, "threshold-percent", 80) / 100;
  const writeQueue = hasFlag(args, "write");

  if (brands.length === 0) {
    throw new Error("Usage: tsx scripts/audit-image-assignment-queue.ts --brands=samsung [--threshold-percent=80] [--write]");
  }

  const prisma = new PrismaClient();
  const summary: Array<Record<string, unknown>> = [];

  for (const brand of brands) {
    const file = manifestPath(brand);
    if (!existsSync(file)) {
      summary.push({ brand, error: `Missing manifest file: ${file}` });
      continue;
    }

    const manifest = JSON.parse(readFileSync(file, "utf8")) as SnapshotManifest;
    const bySlug = new Map<string, ManifestDevice>();
    for (const row of manifest.devices) {
      const full = `${row.slugBase}-${row.gsmaId}`;
      bySlug.set(full, row);
      if (!bySlug.has(row.slugBase)) bySlug.set(row.slugBase, row);
    }

    const devices = (await prisma.device.findMany({
      where: { brand: { slug: brand } },
      select: {
        id: true,
        slug: true,
        name: true,
        mainImage: true,
        images: true,
        brand: { select: { slug: true } },
      },
    })) as DeviceRow[];

    let flagged = 0;
    let written = 0;
    const reasonCounts = new Map<string, number>();

    for (const device of devices) {
      const manifestDevice = bySlug.get(device.slug) || null;
      const candidate = buildCandidate(device, manifestDevice);
      if (!candidate) continue;

      const shouldQueue =
        candidate.confidenceScore < threshold &&
        (
          candidate.reasonCodes.includes("SLUG_MISMATCH") ||
          candidate.reasonCodes.includes("NAME_MISMATCH") ||
          candidate.reasonCodes.includes("MISSING_CANDIDATE_IMAGE") ||
          candidate.reasonCodes.includes("NO_MANIFEST_MATCH")
        );

      if (!shouldQueue) continue;
      flagged += 1;
      for (const code of candidate.reasonCodes) {
        reasonCounts.set(code, (reasonCounts.get(code) || 0) + 1);
      }

      if (!writeQueue) continue;

      await prisma.deviceImageReviewQueue.upsert({
        where: {
          deviceId_sourceType_sourceUrl: {
            deviceId: device.id,
            sourceType: "gsmarena",
            sourceUrl: candidate.sourceUrl || "",
          },
        },
        create: {
          deviceId: device.id,
          sourceType: "gsmarena",
          sourceUrl: candidate.sourceUrl || "",
          reasonCodes: candidate.reasonCodes,
          confidenceScore: candidate.confidenceScore,
          expectedSlug: candidate.expectedSlug || null,
          expectedName: candidate.expectedName || null,
          currentImage: device.mainImage,
          candidateImage: candidate.candidateImage,
          status: "OPEN",
          notes: candidate.notes,
        },
        update: {
          reasonCodes: candidate.reasonCodes,
          confidenceScore: candidate.confidenceScore,
          expectedSlug: candidate.expectedSlug || null,
          expectedName: candidate.expectedName || null,
          currentImage: device.mainImage,
          candidateImage: candidate.candidateImage,
          status: "OPEN",
          notes: candidate.notes,
        },
      });
      written += 1;
    }

    summary.push({
      brand,
      devicesScanned: devices.length,
      threshold,
      flagged,
      queueWritten: written,
      writeQueue,
      reasonCounts: Object.fromEntries(Array.from(reasonCounts.entries()).sort((a, b) => b[1] - a[1])),
    });
  }

  console.log(
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        summary,
      },
      null,
      2,
    ),
  );

  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
