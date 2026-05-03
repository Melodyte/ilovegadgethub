import axios from "axios";
import * as cheerio from "cheerio";
import { existsSync, readFileSync, writeFileSync } from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const BASE_URL = "https://www.gsmarena.com";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function toAbsoluteUrl(href: string): string {
  if (href.startsWith("http")) return href;
  return `${BASE_URL}/${href.replace(/^\//, "")}`;
}

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;
  const raw = readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx < 1) continue;
    const key = trimmed.slice(0, idx).trim();
    const value = trimmed.slice(idx + 1).trim().replace(/^"|"$/g, "");
    if (!process.env[key]) process.env[key] = value;
  }
}

type BrandLink = { name: string; slug: string; href: string };
type MissingDevice = { brand: string; name: string; slug: string; url: string };

function normalizeBrandSlug(slug: string): string {
  if (slug === "o") return "o2";
  if (slug === "telme") return "tel-me";
  return slug;
}

async function main() {
  loadEnvLocal();
  if (process.env.DIRECT_URL) process.env.DATABASE_URL = process.env.DIRECT_URL;

  const client = axios.create({
    timeout: 30_000,
    headers: { "User-Agent": "Mozilla/5.0 (compatible; ilovegadgethub-bot/1.0)" },
  });
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const fetchHtml = async (url: string): Promise<string> => {
    const response = await client.get<string>(url);
    await sleep(150);
    return response.data;
  };

  const makersHtml = await fetchHtml(`${BASE_URL}/makers.php3`);
  const $makers = cheerio.load(makersHtml);
  const brands: BrandLink[] = [];
  $makers(".st-text table a").each((_, element) => {
    const anchor = $makers(element);
    const nameRaw = anchor.text().trim();
    const href = anchor.attr("href");
    if (!href) return;
    const name = nameRaw.replace(/\s*\d+\s*devices?$/i, "").trim();
    brands.push({ name, slug: slugify(name), href: toAbsoluteUrl(href) });
  });

  const prisma = new PrismaClient();
  const dbRows = await prisma.device.findMany({ select: { slug: true, brand: { select: { slug: true } } } });
  const dbIdsByBrand = new Map<string, Set<string>>();
  for (const row of dbRows) {
    const idMatch = row.slug.match(/-(\d+)$/);
    if (!idMatch) continue;
    const brandSlug = row.brand.slug;
    const ids = dbIdsByBrand.get(brandSlug) || new Set<string>();
    ids.add(idMatch[1]);
    dbIdsByBrand.set(brandSlug, ids);
  }
  const missing: MissingDevice[] = [];

  for (const brandRef of brands) {
    const brand = { ...brandRef, slug: normalizeBrandSlug(brandRef.slug) };
    const visited = new Set<string>();
    const queue: string[] = [brand.href];
    const dbIds = dbIdsByBrand.get(brand.slug) || new Set<string>();
    while (queue.length > 0) {
      const pageUrl = queue.shift();
      if (!pageUrl || visited.has(pageUrl)) continue;
      visited.add(pageUrl);

      const html = await fetchHtml(pageUrl);
      const $ = cheerio.load(html);

      $(".makers li a").each((_, element) => {
        const anchor = $(element);
        const href = anchor.attr("href");
        const name = anchor.find("strong span").text().trim() || anchor.find("strong").text().trim();
        if (!href || !name) return;
        const idMatch = href.match(/-(\d+)\.php$/);
        if (!idMatch) return;
        const gsmaId = idMatch[1];
        const slug = `${slugify(name)}-${gsmaId}`;
        if (!dbIds.has(gsmaId)) {
          missing.push({ brand: brand.slug, name, slug, url: toAbsoluteUrl(href) });
        }
      });

      $(".nav-pages a").each((_, element) => {
        const href = $(element).attr("href");
        if (!href) return;
        const nextUrl = toAbsoluteUrl(href);
        if (!visited.has(nextUrl)) queue.push(nextUrl);
      });
    }
  }

  await prisma.$disconnect();

  const missingByBrand = missing.reduce<Record<string, number>>((acc, row) => {
    acc[row.brand] = (acc[row.brand] || 0) + 1;
    return acc;
  }, {});

  const report = {
    generatedAt: new Date().toISOString(),
    brandsScanned: brands.length,
    missingCount: missing.length,
    missingByBrand: Object.fromEntries(Object.entries(missingByBrand).sort((a, b) => b[1] - a[1])),
    sample: missing.slice(0, 100),
    missing,
  };

  const outputPath = path.resolve(process.cwd(), ".cache", "gsmarena", "new-devices-vs-db.json");
  writeFileSync(outputPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ missingCount: report.missingCount, brandsScanned: report.brandsScanned, outputPath }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
