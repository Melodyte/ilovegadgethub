import { createHash } from "crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import * as cheerio from "cheerio";
import pLimit from "p-limit";
import sharp from "sharp";
import { hasFlag, loadEnvLocal, parseListArg } from "./spec-pipeline-utils";

type DeviceRow = {
  id: string;
  name: string;
  slug: string;
  mainImage: string | null;
  brand: { slug: string };
};

type ParsedRow = {
  slugBase: string;
  gsmaId: string;
  detailHtmlFile: string;
};

type VerifyResult = {
  brand: string;
  slug: string;
  name: string;
  detailHtmlFile: string | null;
  remoteUrl: string | null;
  localPath: string | null;
  localSha1: string;
  remoteSha1: string;
  localDHash: string;
  remoteDHash: string;
  dHashDistance: number | null;
  status: "exact-match" | "visual-match" | "mismatch" | "missing-local" | "missing-remote" | "unresolved";
};

const parsedCache = new Map<string, ParsedRow[]>();

function sha1(buffer: Buffer) {
  return createHash("sha1").update(buffer).digest("hex");
}

function hammingDistance(a: string, b: string) {
  if (a.length !== b.length) return Number.MAX_SAFE_INTEGER;
  let count = 0;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) count += 1;
  }
  return count;
}

async function dHash(buffer: Buffer) {
  const pixels = await sharp(buffer).grayscale().resize(9, 8, { fit: "fill" }).raw().toBuffer();
  let bits = "";
  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      const left = pixels[y * 9 + x];
      const right = pixels[y * 9 + x + 1];
      bits += left > right ? "1" : "0";
    }
  }
  return bits;
}

function resolveLocalPath(mainImage: string | null) {
  if (!mainImage || !mainImage.startsWith("/images/")) return null;
  return path.resolve(process.cwd(), "public", mainImage.replace(/^\//, ""));
}

function loadParsedRows(brand: string) {
  const cached = parsedCache.get(brand);
  if (cached) return cached;

  const parsedPath = path.resolve(process.cwd(), ".cache", "gsmarena", brand, `${brand}-parsed-specs.json`);
  if (!existsSync(parsedPath)) {
    parsedCache.set(brand, []);
    return [];
  }

  const parsed = JSON.parse(readFileSync(parsedPath, "utf8")) as { parsed?: ParsedRow[] };
  const rows = parsed.parsed || [];
  parsedCache.set(brand, rows);
  return rows;
}

function resolveDetailHtmlFile(brand: string, slug: string) {
  const direct = path.resolve(process.cwd(), ".cache", "gsmarena", brand, "details", `${slug}.html`);
  if (existsSync(direct)) return direct;

  const rows = loadParsedRows(brand);
  const exact = rows.filter((row) => row.slugBase === slug || `${row.slugBase}-${row.gsmaId}` === slug);
  if (exact.length === 1 && existsSync(exact[0].detailHtmlFile)) return exact[0].detailHtmlFile;

  return null;
}

function extractMainImageUrl(detailHtmlFile: string | null) {
  if (!detailHtmlFile || !existsSync(detailHtmlFile)) return null;
  const html = readFileSync(detailHtmlFile, "utf8");
  const $ = cheerio.load(html);
  const element = $(".specs-photo-main img").first();
  const src = element.attr("src") || element.attr("data-src");
  if (src) {
    if (src.startsWith("http")) return src;
    if (src.startsWith("//")) return `https:${src}`;
    return `https://www.gsmarena.com/${src.replace(/^\//, "")}`;
  }

  const historyMatch = html.match(/HISTORY_ITEM_IMAGE\s*=\s*"([^"]+)"/i);
  if (historyMatch?.[1]) {
    return historyMatch[1];
  }

  const bigpicMatch = html.match(/https?:\/\/fdn2?\.gsmarena\.com\/vv\/bigpic\/[^"'\s)]+/i);
  if (bigpicMatch?.[0]) {
    return bigpicMatch[0];
  }

  return null;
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
  const brands = new Set(parseListArg(args, "brands"));
  const slugs = new Set(parseListArg(args, "slugs"));
  const fix = hasFlag(args, "fix");
  const prisma = new PrismaClient();

  const devices = (await prisma.device.findMany({
    where: {
      ...(brands.size > 0 ? { brand: { slug: { in: Array.from(brands) } } } : {}),
      ...(slugs.size > 0 ? { slug: { in: Array.from(slugs) } } : {}),
    },
    select: {
      id: true,
      name: true,
      slug: true,
      mainImage: true,
      brand: { select: { slug: true } },
    },
  })) as DeviceRow[];

  const limit = pLimit(4);
  const results: VerifyResult[] = [];

  await Promise.all(
    devices.map((device) =>
      limit(async () => {
        try {
          const localPath = resolveLocalPath(device.mainImage);
          const detailHtmlFile = resolveDetailHtmlFile(device.brand.slug, device.slug);
          const remoteUrl = extractMainImageUrl(detailHtmlFile);

          if (!detailHtmlFile || !remoteUrl) {
            results.push({
              brand: device.brand.slug,
              slug: device.slug,
              name: device.name,
              detailHtmlFile,
              remoteUrl,
              localPath,
              localSha1: "",
              remoteSha1: "",
              localDHash: "",
              remoteDHash: "",
              dHashDistance: null,
              status: "unresolved",
            });
            return;
          }

          const remoteBuffer = await fetchBuffer(remoteUrl);
          const remoteSha1 = sha1(remoteBuffer);
          const remoteDHash = await dHash(remoteBuffer);

          if (!localPath || !existsSync(localPath)) {
            if (fix && localPath) {
              mkdirSync(path.dirname(localPath), { recursive: true });
              writeFileSync(localPath, remoteBuffer);
            }
            results.push({
              brand: device.brand.slug,
              slug: device.slug,
              name: device.name,
              detailHtmlFile,
              remoteUrl,
              localPath,
              localSha1: "",
              remoteSha1,
              localDHash: "",
              remoteDHash,
              dHashDistance: null,
              status: "missing-local",
            });
            return;
          }

          const localBuffer = readFileSync(localPath);
          const localSha1 = sha1(localBuffer);
          const localDHash = await dHash(localBuffer);
          const distance = hammingDistance(localDHash, remoteDHash);

          let status: VerifyResult["status"] = "mismatch";
          if (localSha1 === remoteSha1) {
            status = "exact-match";
          } else if (distance <= 2) {
            status = "visual-match";
          }

          if (status === "mismatch" && fix) {
            writeFileSync(localPath, remoteBuffer);
          }

          results.push({
            brand: device.brand.slug,
            slug: device.slug,
            name: device.name,
            detailHtmlFile,
            remoteUrl,
            localPath,
            localSha1,
            remoteSha1,
            localDHash,
            remoteDHash,
            dHashDistance: distance,
            status,
          });
        } catch {
          results.push({
            brand: device.brand.slug,
            slug: device.slug,
            name: device.name,
            detailHtmlFile: null,
            remoteUrl: null,
            localPath: resolveLocalPath(device.mainImage),
            localSha1: "",
            remoteSha1: "",
            localDHash: "",
            remoteDHash: "",
            dHashDistance: null,
            status: "unresolved",
          });
        }
      }),
    ),
  );

  const reportPath = path.resolve(process.cwd(), ".cache", "gsmarena-main-image-verify.json");
  mkdirSync(path.dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, JSON.stringify({ generatedAt: new Date().toISOString(), fix, results }, null, 2));

  const summary = results.reduce(
    (acc, item) => {
      acc[item.status] += 1;
      return acc;
    },
    {
      "exact-match": 0,
      "visual-match": 0,
      mismatch: 0,
      "missing-local": 0,
      "missing-remote": 0,
      unresolved: 0,
    } as Record<VerifyResult["status"], number>,
  );

  console.log(
    JSON.stringify(
      {
        scanned: devices.length,
        fix,
        reportPath,
        ...summary,
        mismatches: results.filter((item) => item.status === "mismatch").slice(0, 120),
        unresolvedSample: results.filter((item) => item.status === "unresolved").slice(0, 120),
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
