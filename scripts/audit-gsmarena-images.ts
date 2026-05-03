import { createHash } from "crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import pLimit from "p-limit";
import { hasFlag, loadEnvLocal, parseListArg } from "./spec-pipeline-utils";

type DeviceRow = {
  id: string;
  name: string;
  slug: string;
  mainImage: string | null;
  images: string[];
  brand: { slug: string };
};

type AuditResult = {
  brand: string;
  slug: string;
  name: string;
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

function resolveGsmaArenaImageFromDetailHtml(detailPath: string | null) {
  if (!detailPath || !existsSync(detailPath)) return null;
  const html = readFileSync(detailPath, "utf8");
  const match = html.match(/(?:https?:)?\/\/fdn2?\.gsmarena\.com\/vv\/bigpic\/[^"'\s)]+/i);
  if (!match) return null;
  return match[0].startsWith("http") ? match[0] : `https:${match[0]}`;
}

async function fetchBuffer(url: string) {
  const response = await fetch(url, { redirect: "follow" });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: ${response.status} ${response.statusText}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;

  const args = process.argv.slice(2);
  const requestedBrands = new Set(parseListArg(args, "brands"));
  const fix = hasFlag(args, "fix");
  const prisma = new PrismaClient();

  const devices = (await prisma.device.findMany({
    where: requestedBrands.size > 0 ? { brand: { slug: { in: Array.from(requestedBrands) } } } : undefined,
    select: {
      id: true,
      name: true,
      slug: true,
      mainImage: true,
      images: true,
      brand: { select: { slug: true } },
    },
  })) as DeviceRow[];

  const limit = pLimit(4);
  const results: AuditResult[] = [];

  await Promise.all(
    devices.map((device) =>
      limit(async () => {
        const localPath = resolveLocalImagePath(device.mainImage);
        const parsedDetailPath = resolveDetailHtmlPathFromParsedRows(device.brand.slug, device.slug, device.name);
        const remoteUrl =
          resolveGsmaArenaImage(device.images) ||
          resolveGsmaArenaImageFromCache(device.brand.slug, device.slug) ||
          resolveGsmaArenaImageFromDetailHtml(parsedDetailPath);

        if (!localPath || !remoteUrl) {
          results.push({
            brand: device.brand.slug,
            slug: device.slug,
            name: device.name,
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
            brand: device.brand.slug,
            slug: device.slug,
            name: device.name,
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
          brand: device.brand.slug,
          slug: device.slug,
          name: device.name,
          localPath,
          remoteUrl,
          localHash,
          remoteHash,
          status,
        });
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

  console.log(
    JSON.stringify(
      {
        scanned: devices.length,
        fix,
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
