import { mkdirSync, writeFileSync } from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import { hasFlag, loadEnvLocal, parseListArg, parseNumberArg } from "./spec-pipeline-utils";

const AUTO_REASONS = new Set(["HASH_MISMATCH", "MISSING_LOCAL_IMAGE"]);

function resolveLocalPath(currentImage: string | null, fallbackSlug: string) {
  if (currentImage && currentImage.startsWith("/images/")) {
    return {
      publicPath: currentImage,
      absolutePath: path.resolve(process.cwd(), "public", currentImage.replace(/^\//, "")),
    };
  }

  const publicPath = `/images/devices/fixes/${fallbackSlug}.jpg`;
  return {
    publicPath,
    absolutePath: path.resolve(process.cwd(), "public", publicPath.replace(/^\//, "")),
  };
}

async function fetchBinary(url: string, timeoutMs = 25000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { redirect: "follow", signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Failed to fetch ${url}: ${response.status} ${response.statusText}`);
    }
    return Buffer.from(await response.arrayBuffer());
  } finally {
    clearTimeout(timeout);
  }
}

function normalizeImageList(existing: string[], mainImage: string) {
  const list = [mainImage, ...existing.filter((value) => value !== mainImage)];
  return Array.from(new Set(list));
}

async function main() {
  loadEnvLocal();
  const args = process.argv.slice(2);
  if (hasFlag(args, "direct-url") && process.env.DIRECT_URL) {
    process.env.DATABASE_URL = process.env.DIRECT_URL;
  }
  const brands = parseListArg(args, "brands");
  const limit = parseNumberArg(args, "limit", 100);
  const dryRun = hasFlag(args, "dry-run");

  const prisma = new PrismaClient();

  async function withDbRetry<T>(fn: () => Promise<T>, attempts = 4): Promise<T> {
    let lastError: unknown = null;
    for (let i = 1; i <= attempts; i += 1) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;
        if (i < attempts) {
          await new Promise((resolve) => setTimeout(resolve, 500 * i));
        }
      }
    }
    throw lastError;
  }

  const queueRows = await withDbRetry(() =>
    prisma.deviceImageReviewQueue.findMany({
    where: {
      status: "OPEN",
      device: brands.length > 0 ? { brand: { slug: { in: brands } } } : undefined,
    },
    include: {
      device: {
        select: {
          id: true,
          slug: true,
          name: true,
          mainImage: true,
          images: true,
        },
      },
    },
    orderBy: [{ confidenceScore: "asc" }, { createdAt: "asc" }],
    take: limit,
  }),
  );

  const candidates = queueRows.filter(
    (row) => row.candidateImage && row.reasonCodes.some((code) => AUTO_REASONS.has(code)),
  );

  let attempted = 0;
  let applied = 0;
  let failed = 0;
  const errors: Array<{ id: string; slug: string; reason: string }> = [];

  for (const row of candidates) {
    attempted += 1;

    try {
      const { publicPath, absolutePath } = resolveLocalPath(row.currentImage, row.device.slug);
      const imageBuffer = await fetchBinary(row.candidateImage as string);

      if (!dryRun) {
        mkdirSync(path.dirname(absolutePath), { recursive: true });
        writeFileSync(absolutePath, imageBuffer);

        await withDbRetry(() =>
          prisma.device.update({
          where: { id: row.deviceId },
          data: {
            mainImage: publicPath,
            images: normalizeImageList(row.device.images, publicPath),
          },
        }),
        );

        await withDbRetry(() =>
          prisma.deviceImageReviewQueue.update({
          where: { id: row.id },
          data: {
            status: "RESOLVED",
            resolvedAt: new Date(),
            resolvedBy: "system:auto-image-queue",
            notes: `${row.notes || ""}\nAuto-applied from candidate image source.`,
          },
        }),
        );
      }

      applied += 1;
    } catch (error) {
      failed += 1;
      errors.push({
        id: row.id.toString(),
        slug: row.device.slug,
        reason: error instanceof Error ? error.message : String(error),
      });
    }
  }

  console.log(
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        brands: brands.length > 0 ? brands : "all",
        dryRun,
        scannedQueueRows: queueRows.length,
        eligibleCandidates: candidates.length,
        attempted,
        applied,
        failed,
        sampleErrors: errors.slice(0, 20),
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
