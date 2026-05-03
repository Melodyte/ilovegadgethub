import axios from "axios";
import * as cheerio from "cheerio";
import { existsSync, readFileSync, writeFileSync } from "fs";
import path from "path";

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

function normalizeBrandSlug(slug: string): string {
  if (slug === "o") return "o2";
  if (slug === "telme") return "tel-me";
  return slug;
}

type BrandLink = { name: string; slug: string; href: string };
type ManifestDevice = { gsmaId: string };
type Manifest = { devices?: ManifestDevice[]; deviceCount?: number };

async function main() {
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
    brands.push({ name, slug: normalizeBrandSlug(slugify(name)), href: toAbsoluteUrl(href) });
  });

  const newlyListed: Array<{ brand: string; name: string; gsmaId: string; url: string }> = [];
  const counts: Record<string, { live: number; cached: number; new: number }> = {};

  for (const brand of brands) {
    const manifestPath = path.resolve(process.cwd(), ".cache", "gsmarena", brand.slug, `${brand.slug}-device-manifest.json`);
    const cachedIds = new Set<string>();
    if (existsSync(manifestPath)) {
      const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as Manifest;
      for (const device of manifest.devices || []) {
        if (device.gsmaId) cachedIds.add(String(device.gsmaId));
      }
    }

    const liveRows: Array<{ name: string; gsmaId: string; url: string }> = [];
    const seenIds = new Set<string>();
    const visited = new Set<string>();
    const queue: string[] = [brand.href];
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
        if (seenIds.has(gsmaId)) return;
        seenIds.add(gsmaId);
        liveRows.push({ name, gsmaId, url: toAbsoluteUrl(href) });
      });

      $(".nav-pages a").each((_, element) => {
        const href = $(element).attr("href");
        if (!href) return;
        const nextUrl = toAbsoluteUrl(href);
        if (!visited.has(nextUrl)) queue.push(nextUrl);
      });
    }

    for (const row of liveRows) {
      if (!cachedIds.has(row.gsmaId)) {
        newlyListed.push({ brand: brand.slug, name: row.name, gsmaId: row.gsmaId, url: row.url });
      }
    }

    counts[brand.slug] = {
      live: liveRows.length,
      cached: cachedIds.size,
      new: liveRows.length - cachedIds.size,
    };
  }

  const report = {
    generatedAt: new Date().toISOString(),
    brandsScanned: brands.length,
    newlyListedCount: newlyListed.length,
    newlyListedByBrand: Object.fromEntries(
      Object.entries(
        newlyListed.reduce<Record<string, number>>((acc, row) => {
          acc[row.brand] = (acc[row.brand] || 0) + 1;
          return acc;
        }, {}),
      ).sort((a, b) => b[1] - a[1]),
    ),
    counts,
    sample: newlyListed.slice(0, 200),
    newlyListed,
  };

  const outputPath = path.resolve(process.cwd(), ".cache", "gsmarena", "new-gsmarena-vs-cache.json");
  writeFileSync(outputPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ brandsScanned: report.brandsScanned, newlyListedCount: report.newlyListedCount, outputPath }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
