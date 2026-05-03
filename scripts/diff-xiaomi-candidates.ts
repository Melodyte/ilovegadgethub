import { existsSync, readFileSync } from "fs";
import path from "path";
import * as cheerio from "cheerio";

type Candidate = { name: string; baseSlug: string; deviceId: string; slug: string };

const GSMARENA_START_URL = "https://www.gsmarena.com/xiaomi-phones-80.php";
const GSMARENA_HOST = "www.gsmarena.com";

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

function slugify(input: string) {
  const base = input
    .toLowerCase()
    .replace(/\+/g, " plus ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base.startsWith("xiaomi-") ? base : `xiaomi-${base}`;
}

function cleanName(input: string) {
  return input.replace(/\s+/g, " ").trim();
}

function isValidGsmaPage(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.hostname === GSMARENA_HOST && parsed.pathname.endsWith(".php");
  } catch {
    return false;
  }
}

async function fetchHtml(url: string) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      Accept: "text/html,application/xhtml+xml",
    },
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Failed to fetch ${url}: ${response.status} ${response.statusText} ${text.slice(0, 200)}`);
  }
  return response.text();
}

function collectPageLinks($: cheerio.CheerioAPI, baseUrl: string) {
  const links = new Set<string>();
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href");
    if (!href) return;
    const abs = new URL(href, baseUrl).toString();
    if (!isValidGsmaPage(abs)) return;
    const p = new URL(abs).pathname.toLowerCase();
    if (p.includes("xiaomi-phones-") || p.includes("-phones-f-80-")) links.add(abs);
  });
  return [...links];
}

function collectDevices($: cheerio.CheerioAPI, baseUrl: string): Candidate[] {
  const seen = new Map<string, Candidate>();

  $(".makers li a[href], ul#maker-list li a[href], .section-body li a[href]").each((_, el) => {
    const a = $(el);
    const href = a.attr("href");
    if (!href) return;

    const abs = new URL(href, baseUrl).toString();
    if (!isValidGsmaPage(abs)) return;
    const pathname = new URL(abs).pathname;
    const idMatch = pathname.match(/-(\d+)\.php$/i);
    if (!idMatch) return;
    if (/phones(-|_)/i.test(pathname)) return;

    const nameFromImage = cleanName(a.find("img").attr("alt") || "");
    const nameFromText = cleanName(a.text());
    const rawTitle = cleanName(a.attr("title") || "");
    const nameFromTitle = rawTitle.replace(/\s+(specs|pictures|review|opinions).*$/i, "").trim();
    const name = nameFromImage || nameFromText || nameFromTitle;
    if (!name) return;

    const baseSlug = slugify(name);
    const key = `${baseSlug}-${idMatch[1]}`;
    seen.set(key, { name, baseSlug, deviceId: idMatch[1], slug: baseSlug });
  });

  return [...seen.values()];
}

async function scrapeXiaomiCandidates(): Promise<Candidate[]> {
  const toVisit = [GSMARENA_START_URL];
  const visited = new Set<string>();
  const seen = new Map<string, Candidate>();

  while (toVisit.length) {
    const pageUrl = toVisit.shift()!;
    if (visited.has(pageUrl)) continue;
    visited.add(pageUrl);

    const html = await fetchHtml(pageUrl);
    const $ = cheerio.load(html);

    for (const device of collectDevices($, pageUrl)) {
      seen.set(device.slug, device);
    }

    for (const link of collectPageLinks($, pageUrl)) {
      if (!visited.has(link)) toVisit.push(link);
    }
  }

  const staged = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
  const counts = new Map<string, number>();
  for (const item of staged) {
    const c = counts.get(item.baseSlug) || 0;
    counts.set(item.baseSlug, c + 1);
    item.slug = c === 0 ? item.baseSlug : `${item.baseSlug}-${item.deviceId}`;
  }

  return staged.sort((a, b) => a.slug.localeCompare(b.slug));
}

async function fetchAllXiaomiDbSlugs(): Promise<string[]> {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl) throw new Error("SUPABASE_URL is missing");
  if (!serviceRoleKey) throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");

  const slugs: string[] = [];
  const pageSize = 250;

  for (let from = 0; ; from += pageSize) {
    const to = from + pageSize - 1;
    const response = await fetch(`${supabaseUrl}/rest/v1/Device?select=slug&order=slug.asc&slug=like.xiaomi-%25`, {
      method: "GET",
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        Accept: "application/json",
        Range: `${from}-${to}`,
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Failed to fetch Xiaomi slugs: ${response.status} ${response.statusText} ${text}`);
    }

    const rows = (await response.json()) as Array<{ slug: string }>;
    slugs.push(...rows.map((row) => row.slug));
    if (rows.length < pageSize) break;
  }

  return [...new Set(slugs)].sort();
}

async function main() {
  loadEnvLocal();

  const localCandidates = await scrapeXiaomiCandidates();
  const localSlugSet = new Set(localCandidates.map((c) => c.slug));

  const dbSlugs = await fetchAllXiaomiDbSlugs();
  const dbSlugSet = new Set(dbSlugs);

  const localOnly = localCandidates.filter((c) => !dbSlugSet.has(c.slug));
  const dbOnly = dbSlugs.filter((slug) => !localSlugSet.has(slug));

  console.log(
    JSON.stringify(
      {
        localCandidateCount: localCandidates.length,
        dbXiaomiSlugCount: dbSlugs.length,
        localOnlyCount: localOnly.length,
        dbOnlyCount: dbOnly.length,
        localOnlySample: localOnly.slice(0, 25),
        dbOnlySample: dbOnly.slice(0, 25),
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
