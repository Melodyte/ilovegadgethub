import { createHash } from "crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import pLimit from "p-limit";
import { hasFlag, loadEnvLocal, parseListArg, parseNumberArg } from "./spec-pipeline-utils";

type DeviceRow = {
  id: string;
  name: string;
  slug: string;
  mainImage: string | null;
  images: string[];
  brand: { slug: string };
};

type AuditResult = {
  deviceId: string;
  brand: string;
  slug: string;
  name: string;
  currentMainImage: string | null;
  localPath: string;
  remoteUrl: string;
  localHash: string;
  remoteHash: string;
  status: "match" | "mismatch" | "missing-local" | "missing-remote" | "skipped";
};

type ParsedSpecsRow = {
  name: string;
  catalogName?: string;
  slugBase: string;
  gsmaId: string;
  detailHtmlFile: string;
};

type ManifestDevice = {
  name: string;
  slugBase: string;
  gsmaId: string;
};

type SnapshotManifest = {
  devices: ManifestDevice[];
};

function sha1(buffer: Buffer) {
  return createHash("sha1").update(buffer).digest("hex");
}

function isGsmaArenaImage(url: string) {
  return /https:\/\/fdn2?\.gsmarena\.com\/vv\/bigpic\//i.test(url);
}

function resolveLocalImagePath(mainImage: string | null) {
  if (!mainImage || !mainImage.startsWith("/images/")) return null;
  return path.resolve(process.cwd(), "public", mainImage.replace(/^\//, ""));
}

function resolveGsmaArenaImage(images: string[]) {
  return images.find(isGsmaArenaImage) || null;
}

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

const parsedRowCache = new Map<string, ParsedSpecsRow[]>();
const manifestCache = new Map<string, SnapshotManifest | null>();

function loadParsedRowsForBrand(brandSlug: string): ParsedSpecsRow[] {
  const cached = parsedRowCache.get(brandSlug);
  if (cached) return cached;

  const parsedPath = path.resolve(process.cwd(), ".cache", "gsmarena", brandSlug, `${brandSlug}-parsed-specs.json`);
  if (!existsSync(parsedPath)) {
    parsedRowCache.set(brandSlug, []);
    return [];
  }

  const report = JSON.parse(readFileSync(parsedPath, "utf8")) as { parsed?: ParsedSpecsRow[] };
  const rows = report.parsed || [];
  parsedRowCache.set(brandSlug, rows);
  return rows;
}

function resolveDetailHtmlPathFromParsedRows(brandSlug: string, slug: string, name: string) {
  const rows = loadParsedRowsForBrand(brandSlug);
  if (rows.length === 0) return null;

  const slugBase = slug.replace(/-\d+$/, "");
  const normalizedName = normalize(name);

  const match = rows.find((row) => {
    const exactSlug = slug === `${row.slugBase}-${row.gsmaId}` || slug === row.slugBase;
    const baseSlug = slugBase === row.slugBase;
    const nameMatch = normalize(row.catalogName || row.name) === normalizedName || normalize(row.name) === normalizedName;
    return exactSlug || baseSlug || nameMatch;
  });

  return match?.detailHtmlFile || null;
}

function resolveGsmaArenaImageFromCache(brandSlug: string, slug: string) {
  const detailPath = path.resolve(process.cwd(), ".cache", "gsmarena", brandSlug, "details", `${slug}.html`);
  if (!existsSync(detailPath)) return null;

  const html = readFileSync(detailPath, "utf8");
  const match = html.match(/(?:https?:)?\/\/fdn2?\.gsmarena\.com\/vv\/bigpic\/[^"'\s)]+/i);
  if (!match) return null;

  return match[0].startsWith("http") ? match[0] : `https:${match[0]}`;
}

function loadManifestForBrand(brandSlug: string): SnapshotManifest | null {
  const cached = manifestCache.get(brandSlug);
  if (cached !== undefined) return cached;

  const manifestPath = path.resolve(process.cwd(), ".cache", "gsmarena", brandSlug, `${brandSlug}-device-manifest.json`);
  if (!existsSync(manifestPath)) {
    manifestCache.set(brandSlug, null);
    return null;
  }

  const parsed = JSON.parse(readFileSync(manifestPath, "utf8")) as SnapshotManifest;
  manifestCache.set(brandSlug, parsed);
  return parsed;
}

function resolveDetailHtmlPathFromManifest(brandSlug: string, slug: string, name: string): string | null {
  const manifest = loadManifestForBrand(brandSlug);
  if (!manifest) return null;

  const baseSlug = slug.replace(/-\d+$/, "");
  const normalizedName = normalize(name);
  const nameNoBrand = normalize(name.replace(new RegExp(`^${brandSlug}\\s+`, "i"), ""));

  const row = manifest.devices.find((device) => {
    const full = `${device.slugBase}-${device.gsmaId}`;
    const normalizedManifestName = normalize(device.name);
    return (
      slug === full ||
      slug === device.slugBase ||
      baseSlug === device.slugBase ||
      normalizedManifestName === normalizedName ||
      normalizedManifestName === nameNoBrand
    );
  });

  if (!row) return null;
  const fullSlug = `${row.slugBase}-${row.gsmaId}`;
  return path.resolve(process.cwd(), ".cache", "gsmarena", brandSlug, "details", `${fullSlug}.html`);
}

function resolveGsmaArenaImageFromDetailHtml(detailPath: string | null) {
  if (!detailPath || !existsSync(detailPath)) return null;
  const html = readFileSync(detailPath, "utf8");
  const match = html.match(/(?:https?:)?\/\/fdn2?\.gsmarena\.com\/vv\/bigpic\/[^"'\s)]+/i);
  if (!match) return null;
  return match[0].startsWith("http") ? match[0] : `https:${match[0]}`;
}

async function fetchBuffer(url: string) {
  let lastError = "unknown";

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);

    try {
      const response = await fetch(url, { redirect: "follow", signal: controller.signal });
      if (!response.ok) {
        throw new Error(`Failed to fetch ${url}: ${response.status} ${response.statusText}`);
      }
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      if (attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  throw new Error(lastError);
}

async function main() {
  loadEnvLocal();
  const args = process.argv.slice(2);
  if (hasFlag(args, "direct-url") && process.env.DIRECT_URL) {
    process.env.DATABASE_URL = process.env.DIRECT_URL;
  }
  const requestedBrands = new Set(parseListArg(args, "brands"));
  const fix = hasFlag(args, "fix");
  const queue = hasFlag(args, "queue");
  const maxDevices = parseNumberArg(args, "max-devices", 0);
  const offset = parseNumberArg(args, "offset", 0);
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

  const allDevices = (await withDbRetry(() =>
    prisma.device.findMany({
    where: requestedBrands.size > 0 ? { brand: { slug: { in: Array.from(requestedBrands) } } } : undefined,
    select: {
      id: true,
      name: true,
      slug: true,
      mainImage: true,
      images: true,
      brand: { select: { slug: true } },
    },
  }),
  )) as DeviceRow[];
  const start = Math.max(0, offset);
  const end = maxDevices > 0 ? start + maxDevices : undefined;
  const devices = allDevices.slice(start, end);

  const limit = pLimit(4);
  const results: AuditResult[] = [];

  await Promise.all(
    devices.map((device) =>
      limit(async () => {
        try {
          const localPath = resolveLocalImagePath(device.mainImage);
          const parsedDetailPath = resolveDetailHtmlPathFromParsedRows(device.brand.slug, device.slug, device.name);
          const manifestDetailPath = resolveDetailHtmlPathFromManifest(device.brand.slug, device.slug, device.name);
          const remoteUrl =
            resolveGsmaArenaImage(device.images) ||
            resolveGsmaArenaImageFromCache(device.brand.slug, device.slug) ||
            resolveGsmaArenaImageFromDetailHtml(parsedDetailPath) ||
            resolveGsmaArenaImageFromDetailHtml(manifestDetailPath);

          if (!localPath || !remoteUrl) {
            results.push({
              deviceId: device.id,
              brand: device.brand.slug,
              slug: device.slug,
              name: device.name,
              currentMainImage: device.mainImage,
              localPath: localPath || "",
              remoteUrl: remoteUrl || "",
              localHash: "",
              remoteHash: "",
              status: !localPath ? "skipped" : "missing-remote",
            });
            return;
          }

          if (!existsSync(localPath)) {
            const remoteBuffer = await fetchBuffer(remoteUrl);
            if (fix) {
              mkdirSync(path.dirname(localPath), { recursive: true });
              writeFileSync(localPath, remoteBuffer);
            }
            results.push({
              deviceId: device.id,
              brand: device.brand.slug,
              slug: device.slug,
              name: device.name,
              currentMainImage: device.mainImage,
              localPath,
              remoteUrl,
              localHash: "",
              remoteHash: sha1(remoteBuffer),
              status: "missing-local",
            });
            return;
          }

          const localBuffer = readFileSync(localPath);
          const remoteBuffer = await fetchBuffer(remoteUrl);
          const localHash = sha1(localBuffer);
          const remoteHash = sha1(remoteBuffer);
          const status = localHash === remoteHash ? "match" : "mismatch";

          if (status === "mismatch" && fix) {
            writeFileSync(localPath, remoteBuffer);
          }

          results.push({
            deviceId: device.id,
            brand: device.brand.slug,
            slug: device.slug,
            name: device.name,
            currentMainImage: device.mainImage,
            localPath,
            remoteUrl,
            localHash,
            remoteHash,
            status,
          });
        } catch {
          results.push({
            deviceId: device.id,
            brand: device.brand.slug,
            slug: device.slug,
            name: device.name,
            currentMainImage: device.mainImage,
            localPath: "",
            remoteUrl: "",
            localHash: "",
            remoteHash: "",
            status: "missing-remote",
          });
        }
      }),
    ),
  );

  const reportPath = path.resolve(process.cwd(), ".cache", "gsmarena-image-audit.json");
  mkdirSync(path.dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, JSON.stringify({ generatedAt: new Date().toISOString(), fix, results }, null, 2));

  const summary = results.reduce(
    (acc, item) => {
      acc[item.status] += 1;
      return acc;
    },
    {
      match: 0,
      mismatch: 0,
      "missing-local": 0,
      "missing-remote": 0,
      skipped: 0,
    } as Record<AuditResult["status"], number>,
  );

  let queueWritten = 0;
  if (queue) {
    for (const item of results) {
      if (item.status === "match") continue;

      const reasonCodes =
        item.status === "mismatch"
          ? ["HASH_MISMATCH"]
          : item.status === "missing-local"
            ? ["MISSING_LOCAL_IMAGE"]
            : item.status === "missing-remote"
              ? ["MISSING_REMOTE_IMAGE"]
              : ["SKIPPED_NO_LOCAL_OR_REMOTE"];

      const confidenceScore =
        item.status === "mismatch"
          ? 0.2
          : item.status === "missing-local"
            ? 0.35
            : item.status === "missing-remote"
              ? 0.3
              : 0.1;

      await withDbRetry(() =>
        prisma.deviceImageReviewQueue.upsert({
        where: {
          deviceId_sourceType_sourceUrl: {
            deviceId: item.deviceId,
            sourceType: "gsmarena",
            sourceUrl: item.remoteUrl || "",
          },
        },
        create: {
          deviceId: item.deviceId,
          sourceType: "gsmarena",
          sourceUrl: item.remoteUrl || "",
          reasonCodes,
          confidenceScore,
          expectedSlug: item.slug,
          expectedName: item.name,
          currentImage: item.currentMainImage,
          candidateImage: item.remoteUrl || null,
          status: "OPEN",
          notes: `Auto-queued by audit-gsmarena-images (${item.status})`,
        },
        update: {
          reasonCodes,
          confidenceScore,
          expectedSlug: item.slug,
          expectedName: item.name,
          currentImage: item.currentMainImage,
          candidateImage: item.remoteUrl || null,
          status: "OPEN",
          notes: `Auto-queued by audit-gsmarena-images (${item.status})`,
        },
      }),
      );
      queueWritten += 1;
    }
  }

  console.log(
    JSON.stringify(
      {
        scanned: devices.length,
        offset: start,
        fix,
        queue,
        queueWritten,
        reportPath,
        ...summary,
        mismatches: results.filter((item) => item.status === "mismatch").slice(0, 120),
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
