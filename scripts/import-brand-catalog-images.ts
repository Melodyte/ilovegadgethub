import axios from "axios";
import * as cheerio from "cheerio";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import { loadEnvLocal, parseStringArg } from "./spec-pipeline-utils";

type ManifestDevice = {
  name: string;
  slugBase: string;
  gsmaId: string;
  deviceUrl: string;
};

type Manifest = {
  devices: ManifestDevice[];
};

function absoluteGsmaUrl(src: string): string {
  if (src.startsWith("http://") || src.startsWith("https://")) return src;
  if (src.startsWith("//")) return `https:${src}`;
  return `https://www.gsmarena.com/${src.replace(/^\//, "")}`;
}

function extensionFromUrl(url: string): string {
  const pathname = new URL(url).pathname.toLowerCase();
  if (pathname.endsWith(".png")) return ".png";
  if (pathname.endsWith(".webp")) return ".webp";
  return ".jpg";
}

function parseCatalogImagesFromPages(pagesDir: string): Map<string, string> {
  const imageById = new Map<string, string>();
  const files = readdirSync(pagesDir).filter((file) => file.endsWith(".html")).sort((a, b) => a.localeCompare(b));

  for (const file of files) {
    const html = readFileSync(path.join(pagesDir, file), "utf8");
    const $ = cheerio.load(html);
    $(".makers li a").each((_, element) => {
      const anchor = $(element);
      const href = anchor.attr("href") || "";
      const img = anchor.find("img").first().attr("src") || anchor.find("img").first().attr("data-src") || "";
      const idMatch = href.match(/-(\d+)\.php$/);
      if (!idMatch || !img) return;
      imageById.set(idMatch[1], absoluteGsmaUrl(img));
    });
  }

  return imageById;
}

function parseFallbackImageFromDetail(detailFile: string): string | null {
  if (!existsSync(detailFile)) return null;
  const html = readFileSync(detailFile, "utf8");
  const $ = cheerio.load(html);
  const src = $(".specs-photo-main img").first().attr("src") || $(".specs-photo-main img").first().attr("data-src") || "";
  return src ? absoluteGsmaUrl(src) : null;
}

async function downloadFile(url: string, destination: string) {
  const response = await axios.get<ArrayBuffer>(url, { responseType: "arraybuffer", timeout: 60_000 });
  writeFileSync(destination, Buffer.from(response.data));
}

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;

  const brand = parseStringArg(process.argv.slice(2), "brand", "").trim().toLowerCase();
  if (!brand) throw new Error("Usage: tsx scripts/import-brand-catalog-images.ts --brand=vivo");

  const root = path.resolve(process.cwd(), ".cache", "gsmarena", brand);
  const manifestPath = path.join(root, `${brand}-device-manifest.json`);
  const pagesDir = path.join(root, "pages");
  const detailsDir = path.join(root, "details");
  const outputDir = path.resolve(process.cwd(), "public", "images", "devices", brand);

  if (!existsSync(manifestPath)) throw new Error(`Manifest not found for ${brand}: ${manifestPath}`);
  if (!existsSync(pagesDir)) throw new Error(`Pages directory not found for ${brand}: ${pagesDir}`);

  mkdirSync(outputDir, { recursive: true });

  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as Manifest;
  const catalogImages = parseCatalogImagesFromPages(pagesDir);
  const prisma = new PrismaClient();

  const existingDevices = await prisma.device.findMany({
    where: { brand: { slug: brand } },
    select: { id: true, slug: true, images: true },
  });
  const dbBySlug = new Map(existingDevices.map((device) => [device.slug, device] as const));

  let downloaded = 0;
  let updated = 0;
  let missing = 0;
  let matchedByBase = 0;
  let unmatchedDevices = 0;
  const missingSlugs: string[] = [];

  for (const device of manifest.devices) {
    const manifestSlug = `${device.slugBase}-${device.gsmaId}`;
    const db = dbBySlug.get(manifestSlug) || dbBySlug.get(device.slugBase);
    if (!db) {
      unmatchedDevices += 1;
      continue;
    }
    if (db.slug === device.slugBase) matchedByBase += 1;

    let imageUrl = catalogImages.get(device.gsmaId) || null;
    if (!imageUrl) imageUrl = parseFallbackImageFromDetail(path.join(detailsDir, `${manifestSlug}.html`));
    if (!imageUrl) {
      missing += 1;
      missingSlugs.push(manifestSlug);
      continue;
    }

    const ext = extensionFromUrl(imageUrl);
    const fileName = `${db.slug}${ext}`;
    const localFile = path.join(outputDir, fileName);
    const localPath = `/images/devices/${brand}/${fileName}`;

    if (!existsSync(localFile)) {
      await downloadFile(imageUrl, localFile);
      downloaded += 1;
    }

    const nextImages = Array.from(new Set([localPath, ...db.images.filter((value) => value !== localPath)]));
    await prisma.device.update({
      where: { id: db.id },
      data: { mainImage: localPath, images: nextImages },
    });
    updated += 1;
  }

  await prisma.$disconnect();

  const report = {
    generatedAt: new Date().toISOString(),
    brand,
    manifestDevices: manifest.devices.length,
    dbDevices: existingDevices.length,
    catalogImagesFound: catalogImages.size,
    downloaded,
    updated,
    matchedByBase,
    unmatchedDevices,
    missing,
    missingSlugs: missingSlugs.slice(0, 100),
  };
  writeFileSync(path.join(root, `${brand}-image-import-report.json`), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
